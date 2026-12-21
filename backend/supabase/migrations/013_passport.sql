begin;
set local lock_timeout = '5s';

-- Each account writes its own case study. Neither the workspace's public flag
-- nor the author's profile publishes anything here.
create table if not exists public.passport_entries (
  workspace uuid references public.hackathons(id) on delete cascade,
  author uuid references auth.users(id) on delete cascade,
  primary key(workspace,author),
  revision uuid not null default gen_random_uuid(),
  story jsonb not null,
  proof jsonb,
  share uuid unique,
  published_at timestamptz,
  listed boolean not null default false,
  check ((share is null) = (published_at is null)),
  check (not listed or share is not null)
);
create index if not exists passport_profile on public.passport_entries(author) where listed;
-- A review belongs to one immutable publication. Retiring its URL removes
-- the reviews even if the same text is published again.
create table if not exists public.passport_reviews (
  publication uuid references public.passport_entries(share) on update cascade on delete cascade,
  reviewer uuid references auth.users(id) on delete cascade,
  primary key(publication,reviewer)
);
alter table public.passport_entries enable row level security;
alter table public.passport_reviews enable row level security;
revoke all on public.passport_entries, public.passport_reviews from public, anon, authenticated;
grant select,insert,update,delete on public.passport_entries, public.passport_reviews to service_role;

create or replace view public.passport_public with (security_invoker=true) as
  select e.share, e.author, e.story, e.proof, e.published_at, e.listed,
    (select count(*)::int from public.passport_reviews r where r.publication=e.share) endorsements
  from public.passport_entries e
  join public.hackathons h on h.id=e.workspace
  where e.share is not null and h.status in ('submitted','won','lost')
    and (h.user_id=e.author or exists (select from public.team_members m
      where m.hackathon_id=e.workspace and m.member_user_id=e.author));
revoke all on public.passport_public from public,anon,authenticated;
grant select on public.passport_public to service_role;

-- Retire links permanently when an author leaves or a submission is withdrawn.
-- The private draft survives. Returning to the team cannot revive an old URL.
create or replace function public.passport_retire() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  w uuid;
  departing uuid;
begin
  if tg_table_name='team_members' then
    w:=old.hackathon_id;
    departing:=old.member_user_id;
    if departing is null then return null; end if;
    if tg_op='UPDATE' and new.member_user_id is not distinct from departing and new.hackathon_id=w then return null; end if;
  else
    if new.status in ('submitted','won','lost') then return null; end if;
    w:=old.id;
  end if;
  delete from public.passport_reviews r using public.passport_entries e
    where e.workspace=w and r.publication=e.share
      and (departing is null or e.author=departing or r.reviewer=departing);
  update public.passport_entries set share=null,published_at=null,listed=false,revision=gen_random_uuid()
    where workspace=w and share is not null and (departing is null or author=departing);
  return null;
end $$;
revoke all on function public.passport_retire() from public,anon,authenticated;
drop trigger if exists passport_leave on public.team_members;
create trigger passport_leave after delete or update of member_user_id,hackathon_id on public.team_members
  for each row execute function public.passport_retire();
drop trigger if exists passport_withdraw on public.hackathons;
create trigger passport_withdraw after update of status on public.hackathons
  for each row when (old.status is distinct from new.status) execute function public.passport_retire();

-- The API supplies the authenticated actor and any GitHub proof. Clients
-- cannot call this function, set a verification badge or choose an author.
create or replace function public.passport_action(
  space_id uuid, actor uuid, op text, expected uuid, body jsonb, evidence jsonb, target uuid, on_profile boolean
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  h record;
  mine public.passport_entries;
  can_publish boolean;
  profile_visible boolean;
  peers jsonb;
begin
  select user_id,status into h from public.hackathons where id=space_id for update;
  if not found or actor is null then return jsonb_build_object('error','denied'); end if;
  if h.user_id is distinct from actor then
    perform 1 from public.team_members where hackathon_id=space_id and member_user_id=actor for share;
    if not found then return jsonb_build_object('error','denied'); end if;
  end if;
  can_publish:=coalesce(h.status in ('submitted','won','lost'),false);
  profile_visible:=exists(select from public.profiles where id=actor and is_public and username is not null);
  select * into mine from public.passport_entries where workspace=space_id and author=actor;
  if op in ('endorse','withdraw') then
    if not can_publish or not exists(select from public.passport_entries
      where workspace=space_id and author<>actor and share=target) then
      return jsonb_build_object('error','denied');
    end if;
    if op='endorse' then
      insert into public.passport_reviews(publication,reviewer) values(target,actor) on conflict do nothing;
    else
      delete from public.passport_reviews where publication=target and reviewer=actor;
    end if;
  elsif op<>'read' then
    if mine.revision is distinct from expected then return jsonb_build_object('error','stale'); end if;
    if op='save' and mine.share is null and body is not null then
      insert into public.passport_entries(workspace,author,story) values(space_id,actor,body)
      on conflict(workspace,author) do update set story=excluded.story,proof=null,revision=gen_random_uuid();
    elsif op='verify' and mine.share is null and evidence is not null and expected is not null then
      update public.passport_entries set proof=evidence,revision=gen_random_uuid() where workspace=space_id and author=actor;
    elsif op='publish' and mine.share is null and expected is not null then
      if not can_publish then return jsonb_build_object('error','stage'); end if;
      if on_profile and not profile_visible then return jsonb_build_object('error','profile'); end if;
      update public.passport_entries set share=gen_random_uuid(),published_at=now(),listed=on_profile,revision=gen_random_uuid()
        where workspace=space_id and author=actor;
    elsif op='hide' and mine.share is not null then
      delete from public.passport_reviews where publication=mine.share;
      update public.passport_entries set share=null,published_at=null,listed=false,revision=gen_random_uuid()
        where workspace=space_id and author=actor;
    elsif op='delete' and expected is not null then
      delete from public.passport_entries where workspace=space_id and author=actor;
    else return jsonb_build_object('error','stale');
    end if;
    select * into mine from public.passport_entries where workspace=space_id and author=actor;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'share',p.share,'story',p.story,'proof',p.proof,'endorsements',p.endorsements,
    'endorsed',exists(select from public.passport_reviews r where r.publication=p.share and r.reviewer=actor)
    ) order by p.published_at desc),'[]'::jsonb) into peers
    from public.passport_public p join public.passport_entries e on p.share=e.share
    where e.workspace=space_id and e.author<>actor;
  return jsonb_build_object('eligible',can_publish,'profile',profile_visible,'peers',peers,
    'mine',case when mine.revision is null then null else jsonb_build_object(
      'revision',mine.revision,'story',mine.story,'proof',mine.proof,'share',mine.share,'listed',mine.listed,
      'endorsements',(select count(*) from public.passport_reviews where publication=mine.share)) end);
end $$;
revoke all on function public.passport_action(uuid,uuid,text,uuid,jsonb,jsonb,uuid,boolean) from public,anon,authenticated;
grant execute on function public.passport_action(uuid,uuid,text,uuid,jsonb,jsonb,uuid,boolean) to service_role;
notify pgrst,'reload schema';
commit;
