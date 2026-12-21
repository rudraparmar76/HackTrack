-- Install after the API and 008. Reuse Vault without changing any discovery jobs.
begin;
create or replace function hacktrack_private.enqueue_event_checks() returns bigint
language sql set search_path='' as $$
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name='hacktrack_api_origin'),'/') || '/api/cron/event-changes',
    headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='hacktrack_cron_secret')),
    timeout_milliseconds := 290000
  ) where exists (
    select 1 from public.event_monitors m join public.event_followers f on f.source=m.source
    where m.next_due<=now() and (m.lease_end is null or m.lease_end<=now())
  )
$$;
revoke all on function hacktrack_private.enqueue_event_checks() from public,anon,authenticated;
select cron.schedule('hacktrack-event-changes','*/15 * * * *',$job$select hacktrack_private.enqueue_event_checks()$job$);
commit;
