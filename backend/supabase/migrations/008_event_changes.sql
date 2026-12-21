begin;

-- One public snapshot per source. A subscription belongs to a person in a workspace.
create table if not exists public.event_monitors (
  source text primary key check (length(source) between 10 and 1024),
  snapshot jsonb not null default '{}',
  history jsonb not null default '[]',
  last_success timestamptz,
  last_attempt timestamptz,
  next_due timestamptz not null default now(),
  lease uuid,
  lease_end timestamptz,
  failed boolean not null default false
);
create index if not exists event_monitors_due on public.event_monitors(next_due);
create table if not exists public.event_followers (
  hackathon_id uuid references public.hackathons(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  source text not null references public.event_monitors(source) on delete cascade,
  primary key(hackathon_id,user_id)
);
create index if not exists event_followers_source on public.event_followers(source);
alter table public.event_monitors enable row level security;
alter table public.event_followers enable row level security;
revoke all on public.event_monitors,public.event_followers from public,anon,authenticated;
grant select,insert,update,delete on public.event_monitors,public.event_followers to service_role;

-- An opt-in is for the URL that was shown, never a replacement chosen by another member.
create or replace function public.clear_event_followers() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='hackathons' then
    delete from public.event_followers where hackathon_id=old.id;
  else
    delete from public.event_followers where hackathon_id=old.hackathon_id and user_id=old.member_user_id;
  end if;
  return null;
end $$;
revoke all on function public.clear_event_followers() from public,anon,authenticated;
drop trigger if exists clear_changed_event on public.hackathons;
create trigger clear_changed_event after update of url on public.hackathons
  for each row when (old.url is distinct from new.url) execute function public.clear_event_followers();
drop trigger if exists clear_former_member on public.team_members;
create trigger clear_former_member after delete or update of member_user_id,hackathon_id on public.team_members
  for each row execute function public.clear_event_followers();

create or replace function public.follow_event(workspace uuid, viewer uuid, original_url text, event_url text)
returns void language plpgsql set search_path='' as $$
begin
  perform 1 from public.hackathons h where h.id=workspace and h.url=original_url
    and (h.user_id=viewer or exists(select 1 from public.team_members m where m.hackathon_id=h.id and m.member_user_id=viewer))
    for update;
  if not found then raise exception 'Workspace changed'; end if;
  insert into public.event_monitors(source) values(event_url) on conflict do nothing;
  insert into public.event_followers values(workspace,viewer,event_url)
    on conflict(hackathon_id,user_id) do update set source=excluded.source;
end $$;

-- A five-minute lease covers the bounded fetch batch. A late worker cannot publish twice.
create or replace function public.claim_event_checks(target text, force_check boolean)
returns table(event_url text, ticket uuid, previous jsonb)
language plpgsql set search_path='' as $$
begin
  if target is null then
    delete from public.event_monitors e where coalesce(e.last_attempt,e.next_due)<now()-interval '30 days'
      and not exists(select 1 from public.event_followers f where f.source=e.source);
  end if;
  return query
  with due as (
    select e.source from public.event_monitors e
    where (target is null or e.source=target)
    and (e.lease_end is null or e.lease_end<=now())
    and (e.next_due<=now() or (target is not null and force_check and e.last_attempt<=now()-interval '5 minutes'))
    and exists(select 1 from public.event_followers f where f.source=e.source)
    order by e.next_due, e.source limit 16 for update skip locked
  )
  update public.event_monitors m set lease=gen_random_uuid(), lease_end=now()+interval '5 minutes',last_attempt=now()
    from due where m.source=due.source returning m.source,m.lease,m.snapshot;
end $$;

-- The snapshot, Guardian refresh, history and inbox delivery commit together.
create or replace function public.finish_event_check(event_url text, ticket uuid, fresh jsonb,
  differences jsonb, cache_key text, requirements jsonb)
returns integer language plpgsql set search_path='' as $$
declare
  prior public.event_monitors%rowtype;
  sent integer:=0;
  summary text;
  updates jsonb;
begin
  select * into prior from public.event_monitors where source=event_url and lease=ticket
    and lease_end>now() for update;
  if not found then return 0; end if;
  if fresh is null or fresh='{}'::jsonb then
    update public.event_monitors set failed=true,lease=null,lease_end=null,next_due=now()+interval '1 hour'
      where source=event_url;
    return 0;
  end if;
  updates:=prior.history;
  if prior.last_success is not null and jsonb_array_length(differences)>0 then
    updates:=jsonb_build_array(jsonb_build_object('detected',now(),'changes',differences)) || updates;
    if jsonb_array_length(updates)>20 then updates:=updates - 20; end if;
    select string_agg(d->>'label',', ') into summary from jsonb_array_elements(differences) d;
    insert into public.notifications(user_id,hackathon_id,message)
      select distinct on (f.user_id) f.user_id,h.id,left(h.name,120)||' · Updated '||summary
      from public.event_followers f join public.hackathons h on h.id=f.hackathon_id
      where f.source=event_url and (f.user_id=h.user_id or exists (
        select 1 from public.team_members m where m.hackathon_id=h.id and m.member_user_id=f.user_id
      )) order by f.user_id,h.id;
    get diagnostics sent=row_count;
  end if;
  if requirements is not null and jsonb_array_length(requirements->'items')>0 then
    insert into public.guardian_rules as r(event_hash,rules,checked_at)
      values(cache_key,requirements,prior.last_attempt)
      on conflict(event_hash) do update set rules=excluded.rules,checked_at=excluded.checked_at
      where r.checked_at <= excluded.checked_at;
  end if;
  update public.event_monitors set snapshot=fresh,history=updates,last_success=now(),failed=false,
    next_due=now()+interval '3 hours',lease=null,lease_end=null where source=event_url;
  return sent;
end $$;
revoke all on function public.follow_event(uuid,uuid,text,text),public.claim_event_checks(text,boolean),
  public.finish_event_check(text,uuid,jsonb,jsonb,text,jsonb) from public,anon,authenticated;
grant execute on function public.follow_event(uuid,uuid,text,text),public.claim_event_checks(text,boolean),
  public.finish_event_check(text,uuid,jsonb,jsonb,text,jsonb) to service_role;
commit;
