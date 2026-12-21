begin;
set local lock_timeout='5s';
-- Existing posts are ordinary listings until their authors explicitly opt in.
alter table public.lft_posts add column if not exists compatibility jsonb;
revoke all on public.lft_posts from public,anon,authenticated;
grant select,insert,update,delete on public.lft_posts to service_role;

-- Raw availability and account identifiers are used only by the API matcher.
-- Reuse the same event and invite rules as browsing. Exclude former members,
-- unrelated workspaces, the viewer and anyone already on the team.
create or replace function public.compatibility_pool(workspace uuid, viewer uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  with mine as (
    select p.id,p.skills,p.compatibility,h.user_id owner_id,
      (h.team_size_max>0 and (select count(*) from public.team_members m
        where m.hackathon_id=h.id)>=h.team_size_max) is_full
    from public.lft_posts p join public.hackathons h on h.id=p.hackathon_id
    where p.hackathon_id=workspace and p.user_id=viewer and p.is_active
      and (h.user_id=viewer or exists(select from public.team_members m
        where m.hackathon_id=workspace and m.member_user_id=viewer))
  ), teammates as (
    select m.member_user_id account from public.team_members m where m.hackathon_id=workspace
    union select owner_id from mine
  )
  select jsonb_build_object(
    'post',me.id,'skills',me.skills,'settings',me.compatibility,'full',coalesce(me.is_full,false),
    'covered',case when me.compatibility is not null then array(
      select distinct unnest(t.skills) from public.lft_posts t
      where t.hackathon_id=workspace and t.user_id in (select account from teammates)
        and t.is_active and t.compatibility is not null
    ) end,
    'candidates',case when me.compatibility is not null and not coalesce(me.is_full,false) then (
      select jsonb_agg(jsonb_build_object(
        'post',p.id,'account',p.user_id,'skills',p.skills,'settings',p.compatibility,
        'history',case when p.compatibility->>'history'='true' then (
          select jsonb_agg(project) from (
            select v.share,v.story->>'title' title,v.story->>'contribution' contribution
            from public.passport_public v join public.profiles pr on pr.id=v.author
            where v.author=p.user_id and v.listed and pr.is_public and pr.username is not null
            order by v.published_at desc limit 3
          ) project
        ) end
      ) order by p.updated_at desc,p.id)
      -- The viewer was authorized in mine. Use the team's invitation status
      -- for every viewer, including members. No target means no recipient.
      from public.teammate_posts(workspace,me.owner_id) b
      join public.lft_posts p on p.id=(b.card->>'id')::uuid
      join public.hackathons source on source.id=p.hackathon_id
      where p.compatibility is not null and p.is_active and p.user_id<>viewer
        and b.card->>'invite_status'='available'
        and not exists(select from teammates t where t.account=p.user_id)
        and (source.user_id=p.user_id or exists(select from public.team_members m
          where m.hackathon_id=source.id and m.member_user_id=p.user_id))
    ) end
  ) from mine me;
$$;
revoke all on function public.compatibility_pool(uuid,uuid) from public,anon,authenticated;
grant execute on function public.compatibility_pool(uuid,uuid) to service_role;

-- Removing a post or losing workspace access must never silently opt someone
-- back into matching when a post or membership is restored.
create or replace function public.clear_compatibility() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='team_members' then
    if tg_op='UPDATE' and old.member_user_id is not distinct from new.member_user_id
      and old.hackathon_id=new.hackathon_id then return null; end if;
    update public.lft_posts set compatibility=null
      where hackathon_id=old.hackathon_id and user_id=old.member_user_id and compatibility is not null;
    return null;
  end if;
  if not new.is_active then new.compatibility:=null; end if;
  return new;
end $$;
revoke all on function public.clear_compatibility() from public,anon,authenticated;
drop trigger if exists clear_matching_on_leave on public.team_members;
create trigger clear_matching_on_leave after delete or update of hackathon_id,member_user_id on public.team_members
  for each row execute function public.clear_compatibility();
drop trigger if exists clear_matching_on_remove on public.lft_posts;
create trigger clear_matching_on_remove before update on public.lft_posts
  for each row execute function public.clear_compatibility();
notify pgrst,'reload schema';
commit;
