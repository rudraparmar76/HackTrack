-- Suppress only confirmed cross-platform matches in the combined feed, before
-- pagination. Keep the original rows available in platform-specific searches.
begin;
create or replace view public.discovery_directory with (security_invoker = true) as
select h.id, h.name, h.platform, h.banner_url, h.description, h.start_date,
       h.end_date, h.registration_deadline, h.submission_deadline, h.prize_pool,
       h.tags, h.source_url, h.status, h.is_public, h.scraped_at
from public.public_hackathons h
where h.is_public and not (
  h.platform in ('MLH', 'Hack Club') and h.registration_deadline is null and
  exists (
    select 1 from public.public_hackathons primary_listing
    where primary_listing.is_public and primary_listing.platform <> h.platform
      and primary_listing.registration_deadline is not null
      and lower(trim(primary_listing.name)) = lower(trim(h.name))
      and (primary_listing.start_date at time zone 'UTC')::date = (h.start_date at time zone 'UTC')::date
      and (primary_listing.end_date at time zone 'UTC')::date = (h.end_date at time zone 'UTC')::date
  )
);
revoke all on public.discovery_directory from public, anon, authenticated;
grant select on public.discovery_directory to service_role;
notify pgrst, 'reload schema';
commit;
