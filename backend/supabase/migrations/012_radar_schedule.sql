-- Install once the radar API is live. Skip network calls while nobody has opted in.
begin;
create or replace function hacktrack_private.enqueue_radar() returns bigint
language sql set search_path='' as $$
 select net.http_post(
    url := rtrim((select decrypted_secret from vault.decrypted_secrets where name='hacktrack_api_origin'),'/') || '/api/cron/opportunity-radar',
    headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='hacktrack_cron_secret')),
    timeout_milliseconds := 120000
 ) where exists (select 1 from public.opportunity_radars where checked_at<=now()-interval '25 minutes')
$$;
revoke all on function hacktrack_private.enqueue_radar() from public,anon,authenticated;
select cron.schedule('hacktrack-opportunity-radar','12,42 * * * *',$job$select hacktrack_private.enqueue_radar()$job$);
commit;
