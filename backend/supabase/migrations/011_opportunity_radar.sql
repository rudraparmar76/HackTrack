begin;
-- One active search per user. Only the guarded API reads preferences.
create table if not exists public.opportunity_radars (
 user_id uuid primary key references auth.users on delete cascade,
 filters jsonb not null,
 version uuid not null default gen_random_uuid(),
 checked_at timestamptz not null default now()
);
create index if not exists radar_due on public.opportunity_radars(checked_at);
create table if not exists public.radar_seen (
 user_id uuid references public.opportunity_radars on delete cascade,
 source text not null,
 primary key(user_id,source)
);
alter table public.opportunity_radars enable row level security;
alter table public.radar_seen enable row level security;
revoke all on public.opportunity_radars, public.radar_seen from public,anon,authenticated;
grant select,insert,update,delete on public.opportunity_radars, public.radar_seen to service_role;
alter table public.notifications add column if not exists radar_url text;

-- Use a change marker to discard stale results if the listing changed during a scan.
create or replace view public.radar_directory with (security_invoker=true) as
 select id,name,source_url,platform,description,tags,start_date,end_date,registration_deadline,
 hashtextextended(to_jsonb(d)::text,0)::text as revision
 from public.discovery_directory d
 where status='open' and is_public
 and (registration_deadline is null or (registration_deadline at time zone 'UTC')::date >= (now() at time zone 'UTC')::date)
 and (end_date is null or (end_date at time zone 'UTC')::date >= (now() at time zone 'UTC')::date);
revoke all on public.radar_directory from public,anon,authenticated;
grant select on public.radar_directory to service_role;

-- Saving creates a quiet baseline. Scans lock the same row and recheck the version
-- so concurrent calls, stale workers and failures cannot create duplicate alerts.
create or replace function public.apply_radar(owner_id uuid, expected uuid, settings jsonb, hits jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare
 current_version uuid;
 stamp timestamptz:=clock_timestamp();
 delivered integer:=0;
begin
 if expected is null then
  if settings is null then return null; end if;
  insert into public.opportunity_radars(user_id,filters,checked_at)
  values(owner_id,settings,stamp) on conflict do nothing returning version into current_version;
  if not found then return null; end if;
 else
  select version into current_version from public.opportunity_radars where user_id=owner_id for update;
  if not found or current_version<>expected then return null; end if;
  if settings is not null then
   update public.opportunity_radars set filters=settings,version=gen_random_uuid(),checked_at=stamp where user_id=owner_id returning version into current_version;
  else
   update public.opportunity_radars set checked_at=stamp where user_id=owner_id;
  end if;
 end if;
 with eligible as (
  select distinct on (h.url) h.url,d.name from jsonb_to_recordset(hits) as h(id uuid,revision text,url text)
  join public.radar_directory d on d.id=h.id and d.revision=h.revision
  where h.url like 'https://%' and length(h.url)<=1024
 ), fresh as (
  insert into public.radar_seen(user_id,source) select owner_id,url from eligible
  on conflict do nothing returning source
 )
 insert into public.notifications(user_id,message,read,radar_url)
 select owner_id,'Radar match · '||left(e.name,220),false,e.url
 from fresh join eligible e on e.url=fresh.source where settings is null;
 get diagnostics delivered=row_count;
 return jsonb_build_object('version',current_version,'checked_at',stamp,'delivered',delivered);
end $$;
revoke all on function public.apply_radar(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.apply_radar(uuid,uuid,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
