-- Apply after the backend and scraper are deployed and both Vault secrets exist.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
declare
  endpoint text;
  shared_secret text;
begin
  select decrypted_secret into endpoint from vault.decrypted_secrets where name='hacktrack_api_origin';
  select decrypted_secret into shared_secret from vault.decrypted_secrets where name='hacktrack_cron_secret';
  if endpoint is null or endpoint !~ '^https://[a-zA-Z0-9.-]+/?$' or coalesce(length(shared_secret),0) < 24 then
    raise exception 'Configure hacktrack_api_origin (HTTPS origin) and hacktrack_cron_secret (at least 24 characters) in Vault first';
  end if;
end $$;

create or replace function hacktrack_private.enqueue_job(job_name text) returns bigint
language sql set search_path = '' as $$
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name='hacktrack_api_origin'),'/') || '/api/cron/' || job_name,
    headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='hacktrack_cron_secret')),
    timeout_milliseconds := 290000
  )
  where job_name in ('scrape-hackathons','reminder-dispatch','daily-deadlines')
$$;
revoke all on function hacktrack_private.enqueue_job(text) from public, anon, authenticated;

-- Named schedules update the same jobs on subsequent installs.
-- Retire the original discovery schedule when upgrading the existing project.
select cron.unschedule(jobid) from cron.job where jobname='scrape-hackathons-every-6-hours';
select cron.schedule('hacktrack-scrape-hackathons','15 */6 * * *',$job$select hacktrack_private.enqueue_job('scrape-hackathons')$job$);
select cron.schedule('hacktrack-reminder-dispatch','*/15 * * * *',$job$select hacktrack_private.enqueue_job('reminder-dispatch')$job$);
select cron.schedule('hacktrack-daily-deadlines','0 7-10 * * *',$job$select hacktrack_private.enqueue_job('daily-deadlines')$job$);
commit;
