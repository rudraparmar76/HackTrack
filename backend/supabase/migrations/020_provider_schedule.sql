-- Enable after deploying the protected worker. Idle ticks make no HTTP calls.
begin;
create or replace function hacktrack_private.enqueue_provider_sync() returns bigint
language sql set search_path='' as $$
  select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name='hacktrack_api_origin'),'/') || '/api/cron/provider-sync',
    headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='hacktrack_cron_secret')),
    timeout_milliseconds := 290000
  ) where exists (select 1 from public.provider_sync where run_at<=now())
$$;
revoke all on function hacktrack_private.enqueue_provider_sync() from public,anon,authenticated;
select cron.schedule('hacktrack-provider-sync','* * * * *',$job$select hacktrack_private.enqueue_provider_sync()$job$);
commit;
