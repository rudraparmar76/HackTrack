begin;
alter table public.provider_connections add column if not exists automatic boolean not null default true;

-- A single durable job per workspace and connection. Never put credentials or commit text here.
create table if not exists public.provider_sync (
  user_id uuid not null,
  provider text not null,
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  version uuid not null default gen_random_uuid(),
  run_at timestamptz,
  checked_at timestamptz,
  failures integer not null default 0,
  repository text,
  activity jsonb,
  primary key (user_id, provider, hackathon_id),
  foreign key (user_id, provider) references public.provider_connections(user_id,provider) on delete cascade,
  check ((provider='github') = (repository is not null))
);
create index if not exists provider_sync_due on public.provider_sync(run_at) where run_at is not null;
alter table public.provider_sync enable row level security;
revoke all on public.provider_sync from public,anon,authenticated;
grant select,insert,update,delete on public.provider_sync to service_role;

create or replace function public.queue_hacktrack_calendar() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and
    row(new.name,new.start_date,new.end_date,new.registration_deadline,new.submission_deadline,new.result_date)
    is not distinct from
    row(old.name,old.start_date,old.end_date,old.registration_deadline,old.submission_deadline,old.result_date)
    then return new;
  end if;
  if tg_op='INSERT' and coalesce(new.start_date,new.end_date,new.registration_deadline,new.submission_deadline,new.result_date) is null
    then return new;
  end if;
  insert into public.provider_sync(user_id,provider,hackathon_id,run_at)
    select user_id,provider,new.id,now() from public.provider_connections
    where user_id=new.user_id and provider='google' and automatic
    on conflict (user_id,provider,hackathon_id) do update
    set run_at=now(),version=gen_random_uuid(),failures=0;
  return new;
end $$;
revoke all on function public.queue_hacktrack_calendar() from public,anon,authenticated;
drop trigger if exists hacktrack_calendar_changed on public.hackathons;
create trigger hacktrack_calendar_changed after insert or update of name,start_date,end_date,registration_deadline,submission_deadline,result_date
  on public.hackathons for each row execute function public.queue_hacktrack_calendar();

-- Claim a bounded batch. A worker that disappears releases its jobs after five minutes.
create or replace function public.claim_provider_sync() returns setof public.provider_sync
language sql set search_path='' as $$
  with due as (
    select user_id,provider,hackathon_id from public.provider_sync
    where run_at<=now() order by run_at limit 12 for update skip locked
  )
  update public.provider_sync s set run_at=now()+interval '5 minutes',version=gen_random_uuid()
  from due where (s.user_id,s.provider,s.hackathon_id)=(due.user_id,due.provider,due.hackathon_id)
  returning s.*
$$;
revoke all on function public.claim_provider_sync() from public,anon,authenticated;
grant execute on function public.claim_provider_sync() to service_role;
commit;
