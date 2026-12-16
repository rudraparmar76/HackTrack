begin;
set local lock_timeout = '5s';

-- Only a confirmed invitation can turn a roster entry into an account membership.
alter table public.team_members add column if not exists member_user_id uuid
  references auth.users(id) on delete set null;
update public.team_members m set member_user_id = i.accepted_user_id
from public.team_invites i join auth.users u on u.id = i.accepted_user_id
where i.status = 'accepted' and i.hackathon_id = m.hackathon_id
  and lower(i.email) = lower(m.email) and lower(u.email) = lower(m.email)
  and u.email_confirmed_at is not null and m.member_user_id is null;

create unique index if not exists hacktrack_account_membership
  on public.team_members(hackathon_id,member_user_id);
create or replace function hacktrack_private.can_access(workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select hacktrack_private.owns(workspace) or exists (
    select 1 from public.team_members
    where hackathon_id = workspace and member_user_id = auth.uid()
  )
$$;
drop policy if exists hacktrack_insert on public.team_members;
create policy hacktrack_insert on public.team_members as restrictive for insert to authenticated
  with check (hacktrack_private.owns(hackathon_id) and member_user_id is null and email is null);

-- Keep the address used for notifications synchronized without transferring access.
create or replace function hacktrack_private.sync_member_address() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.team_members set email=lower(new.email) where member_user_id=new.id;
  return new;
end $$;
drop trigger if exists sync_hacktrack_address on auth.users;
create trigger sync_hacktrack_address after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function hacktrack_private.sync_member_address();

-- Check the recipient and consume the invitation in the same transaction as the grant.
create or replace function public.accept_team_invite(invitation text, account uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  recipient text;
  invited public.team_invites;
begin
  select lower(email) into recipient from auth.users
    where id=account and email_confirmed_at is not null;
  update public.team_invites set status='accepted', accepted_at=now(), accepted_user_id=account
    where token=invitation and status='pending' and lower(email)=recipient
      and expires_at>now()
    returning * into invited;
  if not found then return null; end if;
  insert into public.team_members (hackathon_id, member_user_id, name, email, role)
    values (invited.hackathon_id, account, coalesce(nullif(invited.name,''),split_part(recipient,'@',1)),
            recipient, coalesce(invited.role,'Member'))
    on conflict(hackathon_id,member_user_id) do nothing;
  insert into public.notifications(user_id,hackathon_id,message,read)
    values (invited.invited_by,invited.hackathon_id,recipient || ' accepted your team invite',false);
  return invited.hackathon_id;
end $$;
revoke all on function public.accept_team_invite(text,uuid) from public, anon, authenticated;
grant execute on function public.accept_team_invite(text,uuid) to service_role;
revoke all on function hacktrack_private.sync_member_address() from public, anon, authenticated;

-- A task may only refer to a roster entry in the same workspace.
create or replace function hacktrack_private.check_task_assignment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.team_members where id=new.assignee_id and hackathon_id=new.hackathon_id
  ) then
    raise exception 'Choose a member of this team' using errcode='23514';
  end if;
  return new;
end $$;
drop trigger if exists hacktrack_task_assignment on public.tasks;
create trigger hacktrack_task_assignment before insert or update of assignee_id,hackathon_id on public.tasks
  for each row execute function hacktrack_private.check_task_assignment();

-- Existing Supabase projects can also contain the original trigger helpers.
do $$
begin
  if to_regprocedure('public.handle_new_user()') is not null then
    revoke execute on function public.handle_new_user() from public,anon,authenticated;
    alter function public.handle_new_user() set search_path = pg_catalog, public, pg_temp;
  end if;
  if to_regprocedure('public.auto_create_reminders()') is not null then
    revoke execute on function public.auto_create_reminders() from public,anon,authenticated;
    alter function public.auto_create_reminders() set search_path = pg_catalog, public, pg_temp;
  end if;
  if to_regprocedure('public.is_team_member(uuid)') is not null then
    revoke execute on function public.is_team_member(uuid) from public,anon;
    grant execute on function public.is_team_member(uuid) to authenticated;
  end if;
end $$;
commit;
