begin;
set local lock_timeout='5s';

alter table public.reminders add column if not exists automation_kind text
  check(automation_kind in ('registration','submission','result'));
alter table public.reminders add column if not exists readiness_at timestamptz;

create table if not exists public.event_alert_settings(
  hackathon_id uuid primary key references public.hackathons(id) on delete cascade,
  channel text not null check(channel in ('both','in-app','off'))
);
alter table public.event_alert_settings enable row level security;
revoke all on public.event_alert_settings from public,anon,authenticated;
grant select,insert,update on public.event_alert_settings to service_role;

-- Adopt only unsent owner reminders with both the exact legacy template and schedule.
update public.reminders r set automation_kind=case
  when r.message='Registration for '||h.name||' closes in 7 days!' and r.remind_at=h.registration_deadline-interval '7 days' then 'registration'
  when r.message='Submission for '||h.name||' is due tomorrow!' and r.remind_at=h.submission_deadline-interval '1 day' then 'submission'
  when r.message='Results for '||h.name||' are being announced today!' and r.remind_at=h.result_date then 'result'
end from public.hackathons h
where h.id=r.hackathon_id and h.user_id=r.user_id and not r.sent and r.automation_kind is null
  and r.message in ('Registration for '||h.name||' closes in 7 days!','Submission for '||h.name||' is due tomorrow!','Results for '||h.name||' are being announced today!');

-- Called with the event row locked. No catch-up mail for dates already in the past.
create or replace function public.sync_event_alerts(workspace uuid, only_existing boolean default false)
returns void language plpgsql set search_path='' set timezone='UTC' as $$
declare
  h public.hackathons%rowtype;
  channel_name text;
  slot record;
  existing_id uuid;
begin
  select * into h from public.hackathons where id=workspace for update;
  if not found then return; end if;
  select channel into channel_name from public.event_alert_settings where hackathon_id=h.id;
  channel_name:=coalesce(channel_name,'both');
  for slot in select * from (values
    ('registration',h.registration_deadline::timestamptz-interval '7 days',h.status='interested',
      'Registration for '||h.name||' closes in 7 days!'),
    ('submission',h.submission_deadline::timestamptz-interval '1 day',h.status in ('interested','registered','ideating','building'),
      'Submission for '||h.name||' is due tomorrow!'),
    ('result',h.result_date::timestamptz,h.status in ('interested','registered','ideating','building','submitted'),
      'Results for '||h.name||' are being announced today!')
  ) s(kind,due,enabled,body) loop
    select id into existing_id from public.reminders where hackathon_id=h.id and user_id=h.user_id
      and automation_kind=slot.kind and not sent order by created_at limit 1;
    if only_existing and existing_id is null then continue; end if;
    if slot.enabled is not true or slot.due is null or channel_name='off' then
      delete from public.reminders where hackathon_id=h.id and automation_kind=slot.kind and not sent;
      continue;
    end if;
    -- A new date gets a new delivery key. Never rewrite processed messages.
    delete from public.reminders where hackathon_id=h.id and automation_kind=slot.kind and not sent and
      (id is distinct from existing_id or remind_at<>slot.due or user_id<>h.user_id or type<>channel_name
        or (only_existing and remind_at<now()-interval '1 day'));
    if slot.due>now() and not only_existing and not exists(
      select from public.reminders where hackathon_id=h.id and user_id=h.user_id
        and automation_kind=slot.kind and remind_at=slot.due
    ) then
      insert into public.reminders(hackathon_id,user_id,automation_kind,message,remind_at,type)
        values(h.id,h.user_id,slot.kind,slot.body,slot.due,channel_name);
    elsif slot.due>now() then
      update public.reminders set message=slot.body where id=existing_id and not sent and message<>slot.body;
    end if;
  end loop;
end $$;
revoke all on function public.sync_event_alerts(uuid,boolean) from public,anon,authenticated;
grant execute on function public.sync_event_alerts(uuid,boolean) to service_role;

do $$ declare event_id uuid;
begin
  for event_id in select distinct hackathon_id from public.reminders where automation_kind is not null and not sent
  loop perform public.sync_event_alerts(event_id,true); end loop;
end $$;

create unique index if not exists one_pending_event_alert on public.reminders(hackathon_id,automation_kind)
  where automation_kind is not null and not sent;

create or replace function public.auto_create_reminders()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  perform public.sync_event_alerts(new.id,false);
  return new;
end $$;
revoke all on function public.auto_create_reminders() from public,anon,authenticated;
drop trigger if exists on_hackathon_created on public.hackathons;
create trigger on_hackathon_created after insert or update of name,status,registration_deadline,submission_deadline,result_date
  on public.hackathons for each row execute function public.auto_create_reminders();

create or replace function public.event_alerts(workspace uuid,actor uuid,preference text default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare result jsonb;
begin
  perform from public.hackathons where id=workspace and user_id=actor for update;
  if not found then return null; end if;
  if preference is not null then
    insert into public.event_alert_settings(hackathon_id,channel) values(workspace,preference)
      on conflict(hackathon_id) do update set channel=excluded.channel;
    perform public.sync_event_alerts(workspace,false);
  end if;
  select jsonb_build_object('channel',coalesce((select channel from public.event_alert_settings where hackathon_id=workspace),'both'),
    'pending',coalesce(jsonb_agg(jsonb_build_object('kind',automation_kind,'at',remind_at) order by remind_at),'[]'::jsonb)) into result
  from public.reminders where user_id=actor and hackathon_id=workspace and not sent and automation_kind is not null;
  return result;
end $$;
revoke all on function public.event_alerts(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.event_alerts(uuid,uuid,text) to service_role;
commit;
