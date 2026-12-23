begin;
create table if not exists public.provider_connections (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check(provider in ('github','google')),
  credential text not null,
  revision uuid not null default gen_random_uuid(),
  busy_until timestamptz,
  primary key(user_id,provider)
);
create table if not exists public.calendar_feeds (
  user_id uuid not null references auth.users(id) on delete cascade,
  hackathon_id uuid not null references public.hackathons(id) on delete cascade,
  token_hash text unique not null,
  primary key(user_id,hackathon_id)
);
alter table public.provider_connections enable row level security;
alter table public.calendar_feeds enable row level security;
revoke all on public.provider_connections, public.calendar_feeds from public, anon, authenticated;
grant select, insert, update, delete on public.provider_connections, public.calendar_feeds to service_role;
commit;
