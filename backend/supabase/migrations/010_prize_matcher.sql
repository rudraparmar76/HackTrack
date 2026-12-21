begin;

-- Team inputs and evidence stay behind the workspace API.
create table if not exists public.prize_reports (
  hackathon_id uuid primary key references public.hackathons(id) on delete cascade,
  version uuid not null default gen_random_uuid(),
  report jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.prize_reports enable row level security;
revoke all on public.prize_reports from public, anon, authenticated;
grant select,insert,update,delete on public.prize_reports to service_role;

-- Serialize imports for one workspace. Read only server-generated tasks from
-- the current report and leave manually created or completed tasks untouched.
create or replace function public.add_prize_tasks(workspace uuid, expected uuid, prize_id text)
returns integer language plpgsql set search_path='' as $$
declare
  saved jsonb;
  prize jsonb;
  task_label text;
  added integer := 0;
  idx integer;
begin
  select report into saved from public.prize_reports
    where hackathon_id=workspace and version=expected for update;
  if not found then return -1; end if;
  select p into prize from jsonb_array_elements(saved->'matches') p where p->>'id'=prize_id;
  if not found or prize->>'status'='incompatible' then return -1; end if;
  select coalesce(max(order_index),-1)+1 into idx from public.checklist_items where hackathon_id=workspace;
  for task_label in select jsonb_array_elements_text(prize->'tasks') loop
    if not exists (
      select 1 from public.checklist_items where hackathon_id=workspace
      and lower(regexp_replace(trim(label),'[[:space:]]+',' ','g'))=lower(regexp_replace(trim(task_label),'[[:space:]]+',' ','g'))
    ) then
      insert into public.checklist_items(hackathon_id,label,checked,order_index)
        values(workspace,task_label,false,idx+added);
      added:=added+1;
    end if;
  end loop;
  return added;
end $$;
revoke all on function public.add_prize_tasks(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.add_prize_tasks(uuid,uuid,text) to service_role;
commit;
