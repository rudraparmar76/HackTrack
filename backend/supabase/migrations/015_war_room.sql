begin;
set local lock_timeout='5s';

-- Keep emergency planning independent of the original tasks and submission checks.
create table if not exists public.war_rooms (
  hackathon_id uuid primary key references public.hackathons(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  settings jsonb not null check (jsonb_typeof(settings)='object')
);
alter table public.war_rooms enable row level security;
revoke all on public.war_rooms from public,anon,authenticated;
grant select,insert,update on public.war_rooms to service_role;

-- One consistent read across the board, checklist and last signed-out submission check.
create or replace function public.war_room_snapshot(workspace uuid,actor uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'date',h.submission_deadline,'stage',h.status,'url',h.url,'description',h.description,
    'min',h.team_size_min,'max',h.team_size_max,'revision',w.revision,'settings',w.settings,
    'manual',g.inputs->>'rules','report',g.report,
    'team',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'role',m.role) order by m.id)
      from public.team_members m where m.hackathon_id=h.id and m.member_user_id is distinct from h.user_id),'[]'),
    'tasks',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'stage',t.status,
      'priority',t.priority,'owner',t.assignee_id) order by t.position,t.id)
      from public.tasks t where t.hackathon_id=h.id),'[]'),
    'list',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.label,'done',c.checked)
      order by c.order_index,c.id) from public.checklist_items c where c.hackathon_id=h.id),'[]'),
    'ticks',coalesce((select jsonb_agg(x.requirement) from public.guardian_ticks x where x.hackathon_id=h.id),'[]')
  )
  from public.hackathons h
  left join public.war_rooms w on w.hackathon_id=h.id
  left join public.guardian_work g on g.hackathon_id=h.id
  where h.id=workspace and (h.user_id=actor or exists(
    select from public.team_members m where m.hackathon_id=h.id and m.member_user_id=actor));
$$;

-- Compare and swap the shared settings so two teammates cannot silently overwrite each other.
create or replace function public.save_war_room(workspace uuid,actor uuid,expected uuid,plan jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  if not exists(select from public.hackathons h where h.id=workspace and
    (h.user_id=actor or exists(select from public.team_members m
      where m.hackathon_id=h.id and m.member_user_id=actor))) then return false; end if;
  if expected is null then
    insert into public.war_rooms(hackathon_id,settings) values(workspace,plan) on conflict do nothing;
  else
    update public.war_rooms set settings=plan,revision=gen_random_uuid()
      where hackathon_id=workspace and revision=expected;
  end if;
  return found;
end $$;
revoke all on function public.war_room_snapshot(uuid,uuid),public.save_war_room(uuid,uuid,uuid,jsonb)
  from public,anon,authenticated;
grant execute on function public.war_room_snapshot(uuid,uuid),public.save_war_room(uuid,uuid,uuid,jsonb)
  to service_role;
commit;
