-- Operator-triggered TinyFish runs claim an unused slot, never reset the meter.
-- After the first UTC batch a manual run can bring forward this day's second
-- batch. The existing scheduled claim then skips it, even during a race.
begin;
create or replace function public.claim_manual_tinyfish()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  midday timestamptz := date_bin(interval '1 day', now(), timestamptz '2026-01-01 00:00:00+00') + interval '12 hours';
begin
  if public.claim_discovery_interval('tinyfish') then return true; end if;
  if now() >= midday then return false; end if;
  update hacktrack_private.discovery_intervals
    set reserved_at = midday
    where source = 'tinyfish' and reserved_at = midday - interval '12 hours';
  return found;
end $$;
revoke all on function public.claim_manual_tinyfish() from public, anon, authenticated;
grant execute on function public.claim_manual_tinyfish() to service_role;
notify pgrst, 'reload schema';
commit;
