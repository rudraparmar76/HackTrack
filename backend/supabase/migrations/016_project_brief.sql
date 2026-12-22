begin;
set local lock_timeout='5s';

-- Private to the event team, even when the hackathon itself is listed publicly.
create table if not exists public.project_briefs (
  hackathon_id uuid primary key references public.hackathons(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  plan jsonb not null check (jsonb_typeof(plan)='object')
);
alter table public.project_briefs enable row level security;
revoke all on public.project_briefs from public,anon,authenticated;
grant select, insert, update, delete on public.project_briefs to service_role;

-- The server builds the plan. Imports can select only rows in the reviewed revision.
create or replace function public.project_brief_action(
  workspace uuid, actor uuid, operation text, expected uuid, payload jsonb
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  current_plan public.project_briefs%rowtype;
  item text;
  added_tasks int := 0;
  added_checks int := 0;
begin
  perform 1 from public.hackathons h where h.id=workspace and
    (h.user_id=actor or exists(select from public.team_members m
      where m.hackathon_id=h.id and m.member_user_id=actor)) for update;
  if not found then return null; end if;
  select * into current_plan from public.project_briefs where hackathon_id=workspace;
  if operation <> 'read' and current_plan.revision is distinct from expected then
    return jsonb_build_object('conflict',true);
  end if;
  if operation='save' then
    insert into public.project_briefs (hackathon_id,plan) values (workspace,payload)
      on conflict (hackathon_id) do update set plan=excluded.plan,revision=gen_random_uuid()
      returning * into current_plan;
  elsif operation='clear' then
    delete from public.project_briefs where hackathon_id=workspace;
    current_plan := null;
  elsif operation='apply' and current_plan.revision is not null then
    for item in select value from jsonb_array_elements_text(current_plan.plan->'tasks')
      where (payload->'tasks') ? value loop
      if not exists(select from public.tasks where hackathon_id=workspace and lower(btrim(title))=lower(item)) then
        insert into public.tasks(hackathon_id,title,status,priority,position)
          select workspace,item,'idea','medium',coalesce(max(position),-1)+1
          from public.tasks where hackathon_id=workspace;
        added_tasks := added_tasks+1;
      end if;
    end loop;
    for item in select value from jsonb_array_elements_text(current_plan.plan->'checks')
      where (payload->'checks') ? value loop
      if not exists(select from public.checklist_items where hackathon_id=workspace and lower(btrim(label))=lower(item)) then
        insert into public.checklist_items(hackathon_id,label,checked,order_index)
          select workspace,item,false,coalesce(max(order_index),-1)+1
          from public.checklist_items where hackathon_id=workspace;
        added_checks := added_checks+1;
      end if;
    end loop;
  elsif operation <> 'read' then
    return jsonb_build_object('conflict',true);
  end if;
  return jsonb_build_object('revision',current_plan.revision,'plan',current_plan.plan,
    'addedTasks',added_tasks,'addedChecks',added_checks);
end $$;
revoke all on function public.project_brief_action(uuid,uuid,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.project_brief_action(uuid,uuid,text,uuid,jsonb) to service_role;
commit;
