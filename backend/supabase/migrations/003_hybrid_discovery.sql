-- Apply after 002 and the discovery API. No credentials are embedded here.
begin;

create table if not exists hacktrack_private.discovery_intervals (
  source text primary key check (source in ('firecrawl','tinyfish')),
  reserved_at timestamptz not null
);
revoke all on hacktrack_private.discovery_intervals from public, anon, authenticated;

-- One batch per interval across all replicas and retries. A failed or timed-out
-- batch consumes the slot because an upstream call may already have been billed.
create or replace function public.claim_discovery_interval(provider text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  period interval;
begin
  period := case provider when 'firecrawl' then interval '6 hours'
                         when 'tinyfish' then interval '12 hours' end;
  if period is null then return false; end if;
  insert into hacktrack_private.discovery_intervals as slot(source, reserved_at)
    values (provider, date_bin(period, now(), timestamptz '2026-01-01 00:00:00+00'))
  on conflict (source) do update set reserved_at = excluded.reserved_at
    where slot.reserved_at < excluded.reserved_at;
  return found;
end $$;
revoke all on function public.claim_discovery_interval(text) from public, anon, authenticated;
grant execute on function public.claim_discovery_interval(text) to service_role;

create or replace function hacktrack_private.close_expired_events()
returns bigint language plpgsql set search_path = '' as $$
declare
  changed bigint;
  today date := (now() at time zone 'UTC')::date;
begin
  -- Preserve date-only deadlines for their entire UTC day. Never delete user data.
  update public.public_hackathons set status='closed'
  where is_public and status='open' and (
    (registration_deadline at time zone 'UTC')::date < today or
    (end_date at time zone 'UTC')::date < today or
    (registration_deadline is null and platform in ('MLH','Hack Club','ETHGlobal')
      and (start_date at time zone 'UTC')::date < today)
  );
  get diagnostics changed = row_count;
  return changed;
end $$;
revoke all on function hacktrack_private.close_expired_events() from public, anon, authenticated;

create or replace function hacktrack_private.enqueue_job(job_name text) returns bigint
language sql set search_path = '' as $$
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name='hacktrack_api_origin'),'/') || '/api/cron/' || job_name,
    headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='hacktrack_cron_secret')),
    timeout_milliseconds := 290000
  )
  where job_name in ('scrape-hackathons','discover-direct','discover-firecrawl','discover-tinyfish','reminder-dispatch','daily-deadlines')
$$;
revoke all on function hacktrack_private.enqueue_job(text) from public, anon, authenticated;

-- Stagger the jobs in UTC. Keep the existing reminder and digest schedules.
select cron.schedule('hacktrack-scrape-hackathons','15 */3 * * *',$job$select hacktrack_private.enqueue_job('scrape-hackathons')$job$);
select cron.schedule('hacktrack-discover-direct','20 */3 * * *',$job$select hacktrack_private.enqueue_job('discover-direct')$job$);
select cron.schedule('hacktrack-discover-firecrawl','25 */6 * * *',$job$select hacktrack_private.enqueue_job('discover-firecrawl')$job$);
select cron.schedule('hacktrack-discover-tinyfish','35 */12 * * *',$job$select hacktrack_private.enqueue_job('discover-tinyfish')$job$);
select cron.schedule('hacktrack-close-expired','5 * * * *',$job$select hacktrack_private.close_expired_events()$job$);
commit;
