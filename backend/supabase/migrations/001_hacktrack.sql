begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade, email text, name text, avatar_url text,
  username text unique, display_name text, bio text, github_url text, linkedin_url text, twitter_url text,
  is_public boolean not null default false, created_at timestamptz default now(), updated_at timestamptz default now()
);
alter table public.profiles add column if not exists updated_at timestamptz default now();
create table if not exists public.hackathons (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  name text not null, url text, platform text, description text, banner_url text, prize_pool text,
  start_date date, end_date date, registration_deadline date, submission_deadline date, result_date date,
  team_size_min int, team_size_max int, status text default 'interested', won boolean default false,
  placement text, is_public boolean default false, tags text[] default '{}', created_at timestamptz default now()
);
alter table public.hackathons add column if not exists resource_links jsonb not null default '[]';
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  name text not null, email text, role text, created_at timestamptz default now()
);
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  title text not null, description text, status text default 'idea', priority text default 'medium',
  due_date date, assignee_id uuid references public.team_members on delete set null, position int default 0, created_at timestamptz default now()
);
create table if not exists public.problem_statements (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  title text not null, track text, description text, created_at timestamptz default now()
);
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  user_id uuid references auth.users on delete set null, content text, updated_at timestamptz default now(), created_at timestamptz default now()
);
create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  label text not null, checked boolean default false, order_index int default 0, created_at timestamptz default now()
);
create table if not exists public.hackathon_ideas (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  user_id uuid not null references auth.users on delete cascade, ideas jsonb not null, created_at timestamptz default now()
);
create table if not exists public.lft_posts (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  user_id uuid not null references auth.users on delete cascade, skills text[], looking_for text[], message text,
  discord_handle text, twitter_handle text, is_active boolean default true, updated_at timestamptz default now(),
  created_at timestamptz default now(), unique(hackathon_id,user_id)
);
create table if not exists public.public_hackathons (
  id uuid primary key default gen_random_uuid(), name text not null, platform text, banner_url text, description text,
  start_date date, end_date date, registration_deadline date, prize_pool text, tags text[], source_url text not null unique,
  status text default 'open', is_public boolean default true, scraped_at timestamptz default now()
);
alter table public.public_hackathons add column if not exists submission_deadline date;
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  hackathon_id uuid references public.hackathons on delete cascade, message text not null, remind_at timestamptz not null,
  type text not null check(type in ('email','both','in-app')), sent boolean not null default false, created_at timestamptz default now()
);
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  hackathon_id uuid references public.hackathons on delete cascade, message text not null, read boolean default false,
  created_at timestamptz default now()
);
create table if not exists public.email_deliveries (
  delivery_key text primary key, accepted_at timestamptz not null default now()
);
create table if not exists public.team_invites (
  id uuid primary key default gen_random_uuid(), hackathon_id uuid not null references public.hackathons on delete cascade,
  name text, email text not null, role text, token text not null unique, status text not null default 'pending',
  invited_by uuid not null, accepted_user_id uuid, expires_at timestamptz, accepted_at timestamptz,
  created_at timestamptz default now(), updated_at timestamptz default now()
);

create unique index if not exists hacktrack_public_source on public.public_hackathons(source_url);

create unique index if not exists hacktrack_pending_invites on public.team_invites(hackathon_id,lower(email)) where status='pending';

create schema if not exists hacktrack_private;
revoke all on schema hacktrack_private from public;
grant usage on schema hacktrack_private to authenticated;
create table if not exists hacktrack_private.request_counts (
  user_id uuid not null references auth.users on delete cascade,
  action text not null, bucket bigint not null, uses int not null,
  primary key (user_id, action)
);
revoke all on hacktrack_private.request_counts from public, anon, authenticated;
create or replace function public.consume_request_budget(account uuid, operation text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare period int; maximum int; current_bucket bigint;
begin
  case operation
    when 'import' then period := 600; maximum := 20;
    when 'invite' then period := 3600; maximum := 30;
    else raise exception 'Unknown operation';
  end case;
  current_bucket := floor(extract(epoch from now()) / period);
  insert into hacktrack_private.request_counts as counts values(account,operation,current_bucket,1)
    on conflict(user_id,action) do update set bucket=excluded.bucket,
      uses=case when counts.bucket=excluded.bucket then counts.uses+1 else 1 end
    where counts.bucket<>excluded.bucket or counts.uses<maximum;
  return found;
end $$;
revoke all on function public.consume_request_budget(uuid,text) from public, anon, authenticated;
grant execute on function public.consume_request_budget(uuid,text) to service_role;
create or replace function hacktrack_private.owns(workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.hackathons where id = workspace and user_id = auth.uid())
$$;
create or replace function hacktrack_private.can_access(workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select hacktrack_private.owns(workspace) or exists(
    select 1 from public.team_members where hackathon_id = workspace and lower(email) = lower(auth.jwt()->>'email')
  )
$$;
revoke all on function hacktrack_private.owns(uuid), hacktrack_private.can_access(uuid) from public;
grant execute on function hacktrack_private.owns(uuid), hacktrack_private.can_access(uuid) to authenticated;

-- Existing permissive policies cannot widen the restrictive workspace boundaries.
do $$ declare t text; begin
  foreach t in array array['hackathons','team_members','tasks','notes','problem_statements','reminders','profiles',
    'notifications','email_deliveries','team_invites','public_hackathons','lft_posts','hackathon_ideas','checklist_items'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('drop policy if exists hacktrack_session on public.%I',t);
    if t in ('email_deliveries','public_hackathons','lft_posts','hackathon_ideas','checklist_items') then continue; end if;
    execute format('create policy hacktrack_session on public.%I to authenticated using (true) with check (true)',t);
  end loop;
end $$;

grant select, insert, delete, update(name,url,start_date,end_date,registration_deadline,submission_deadline,team_size_min,team_size_max,prize_pool,description,status,won,placement) on public.hackathons to authenticated;
drop policy if exists hacktrack_select on public.hackathons;
create policy hacktrack_select on public.hackathons as restrictive for select to authenticated
  using (user_id = auth.uid() or hacktrack_private.can_access(id));
drop policy if exists hacktrack_insert on public.hackathons;
create policy hacktrack_insert on public.hackathons as restrictive for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists hacktrack_delete on public.hackathons;
create policy hacktrack_delete on public.hackathons as restrictive for delete to authenticated
  using (user_id = auth.uid());
drop policy if exists hacktrack_update on public.hackathons;
create policy hacktrack_update on public.hackathons as restrictive for update to authenticated
  using (hacktrack_private.can_access(id)) with check (hacktrack_private.can_access(id));

grant select,insert,delete,update(name,role) on public.team_members to authenticated;
drop policy if exists hacktrack_select on public.team_members;
create policy hacktrack_select on public.team_members as restrictive for select to authenticated
  using (hacktrack_private.can_access(hackathon_id));
drop policy if exists hacktrack_insert on public.team_members;
create policy hacktrack_insert on public.team_members as restrictive for insert to authenticated
  with check (hacktrack_private.owns(hackathon_id));
drop policy if exists hacktrack_update on public.team_members;
create policy hacktrack_update on public.team_members as restrictive for update to authenticated
  using (hacktrack_private.owns(hackathon_id)) with check (hacktrack_private.owns(hackathon_id));
drop policy if exists hacktrack_delete on public.team_members;
create policy hacktrack_delete on public.team_members as restrictive for delete to authenticated
  using (hacktrack_private.owns(hackathon_id));

grant select,insert,delete,update(title,description,status,priority,due_date,assignee_id,position) on public.tasks to authenticated;
drop policy if exists hacktrack_all on public.tasks;
create policy hacktrack_all on public.tasks as restrictive for all to authenticated
  using (hacktrack_private.can_access(hackathon_id)) with check (hacktrack_private.can_access(hackathon_id));

grant select,insert,update(content,updated_at) on public.notes to authenticated;
drop policy if exists hacktrack_select on public.notes;
create policy hacktrack_select on public.notes as restrictive for select to authenticated
  using (hacktrack_private.can_access(hackathon_id));
drop policy if exists hacktrack_insert on public.notes;
create policy hacktrack_insert on public.notes as restrictive for insert to authenticated
  with check (hacktrack_private.can_access(hackathon_id) and user_id = auth.uid());
drop policy if exists hacktrack_update on public.notes;
create policy hacktrack_update on public.notes as restrictive for update to authenticated
  using (hacktrack_private.can_access(hackathon_id)) with check (hacktrack_private.can_access(hackathon_id));

grant select,insert,delete on public.problem_statements to authenticated;
drop policy if exists hacktrack_all on public.problem_statements;
create policy hacktrack_all on public.problem_statements as restrictive for all to authenticated
  using (hacktrack_private.can_access(hackathon_id)) with check (hacktrack_private.can_access(hackathon_id));

grant select,insert(user_id,hackathon_id,message,type,remind_at),delete on public.reminders to authenticated;
drop policy if exists hacktrack_select on public.reminders;
create policy hacktrack_select on public.reminders as restrictive for select to authenticated
  using (user_id = auth.uid());
drop policy if exists hacktrack_delete on public.reminders;
create policy hacktrack_delete on public.reminders as restrictive for delete to authenticated
  using (user_id = auth.uid());
drop policy if exists hacktrack_insert on public.reminders;
create policy hacktrack_insert on public.reminders as restrictive for insert to authenticated
  with check (user_id = auth.uid() and (hackathon_id is null or hacktrack_private.can_access(hackathon_id)));

grant select,update(read) on public.notifications to authenticated;
drop policy if exists hacktrack_all on public.notifications;
create policy hacktrack_all on public.notifications as restrictive for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select(username,updated_at,is_public,id) on public.profiles to authenticated;
drop policy if exists hacktrack_select on public.profiles;
create policy hacktrack_select on public.profiles as restrictive for select to authenticated
  using (id = auth.uid());

grant select(id,email,role,status,created_at,hackathon_id) on public.team_invites to authenticated;
drop policy if exists hacktrack_select on public.team_invites;
create policy hacktrack_select on public.team_invites as restrictive for select to authenticated
  using (hacktrack_private.owns(hackathon_id));

grant select(username,updated_at,is_public) on public.profiles to anon;
drop policy if exists hacktrack_directory on public.profiles;
create policy hacktrack_directory on public.profiles for select to anon using(is_public);
drop policy if exists hacktrack_public_only on public.profiles;
create policy hacktrack_public_only on public.profiles as restrictive for select to anon using(is_public);

create or replace function public.complete_due_reminder(reminder_id uuid) returns void
language plpgsql set search_path = '' as $$
declare r public.reminders;
begin
  update public.reminders set sent = true where id = reminder_id and sent = false and remind_at <= now() returning * into r;
  if found then
    insert into public.notifications(user_id,hackathon_id,message,read)
      values (r.user_id,r.hackathon_id,r.message,false);
  end if;
end $$;
revoke all on function public.complete_due_reminder(uuid) from public, anon, authenticated;
grant execute on function public.complete_due_reminder(uuid) to service_role;

create or replace function hacktrack_private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles as profile(id,email,name,avatar_url,is_public) values
    (new.id,new.email,new.raw_user_meta_data->>'name',new.raw_user_meta_data->>'avatar_url',false)
    on conflict(id) do update set email=excluded.email,
      is_public=case when tg_op='INSERT' then false else profile.is_public end;
  return new;
end $$;
drop trigger if exists hacktrack_sync_profile on auth.users;
-- Postgres runs same-event triggers alphabetically. Let the legacy username
-- generator (on_auth_user_created) insert its profile before our upsert.
drop trigger if exists sync_hacktrack_profile on auth.users;
create trigger sync_hacktrack_profile after insert or update of email on auth.users
  for each row execute function hacktrack_private.sync_profile();
insert into public.profiles(id,email,name,is_public) select id,email,raw_user_meta_data->>'name',false from auth.users on conflict(id) do nothing;

create index if not exists hacktrack_due_reminders on public.reminders(remind_at) where not sent;
create index if not exists hacktrack_membership on public.team_members(hackathon_id,lower(email));
commit;
