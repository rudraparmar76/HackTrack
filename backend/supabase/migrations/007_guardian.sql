begin;

-- Only the API service can access these tables. A public profile never exposes team checks.
create table if not exists public.guardian_rules (
  event_hash text primary key,
  rules jsonb not null,
  checked_at timestamptz not null default now()
);
create table if not exists public.guardian_work (
  hackathon_id uuid primary key references public.hackathons(id) on delete cascade,
  inputs jsonb not null,
  report jsonb not null
);
create table if not exists public.guardian_ticks (
  hackathon_id uuid references public.hackathons(id) on delete cascade,
  requirement text check (length(requirement) = 64),
  primary key (hackathon_id, requirement)
);
create table if not exists public.guardian_shares (
  viewer_hash text primary key,
  owner_hash text unique not null,
  snapshot jsonb not null,
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create index if not exists guardian_expiry on public.guardian_shares(expires_at);
create table if not exists public.guardian_limits (
  bucket text primary key,
  uses int not null,
  expires_at timestamptz not null
);
do $$
declare t text;
begin
  foreach t in array array['guardian_rules','guardian_work','guardian_ticks','guardian_shares','guardian_limits'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- A single counter across serverless instances. Only a hashed identity reaches Postgres.
create or replace function public.guardian_budget(identity_hash text, max_uses integer)
returns boolean language plpgsql set search_path = '' as $$
declare allowed boolean;
begin
  delete from public.guardian_limits where expires_at <= now();
  delete from public.guardian_shares where expires_at <= now();
  delete from public.guardian_rules where checked_at < now() - interval '7 days';
  insert into public.guardian_limits as counter values(identity_hash,1,now()+interval '10 minutes')
    on conflict(bucket) do update set uses=counter.uses+1 where counter.uses < max_uses
    returning true into allowed;
  return coalesce(allowed,false);
end $$;
revoke all on function public.guardian_budget(text,integer) from public, anon, authenticated;
grant execute on function public.guardian_budget(text,integer) to service_role;
commit;
