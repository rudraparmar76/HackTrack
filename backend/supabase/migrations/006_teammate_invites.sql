begin;

-- Only expose an address to the inviter if they supplied it themselves.
alter table public.team_invites add column if not exists via_post boolean not null default false;
drop policy if exists hide_post_invites on public.team_invites;
create policy hide_post_invites on public.team_invites as restrictive for select to authenticated
  using (not via_post);

-- Mirror sendEmail's idempotency key. A failed delivery must still be retryable.
create or replace function hacktrack_private.invite_sent(invite_id uuid, address text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.email_deliveries
    where delivery_key = encode(sha256(convert_to('invite/' || invite_id || '/' || lower(address), 'UTF8')), 'hex')
  );
$$;
revoke all on function hacktrack_private.invite_sent(uuid,text) from public, anon, authenticated;

create or replace function public.pending_team_invites(workspace uuid)
returns table(id uuid, email text, name text, role text, status text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, case when i.via_post then null else i.email::text end, i.name::text,
         i.role::text, i.status::text, i.created_at
  from public.team_invites i join public.hackathons h on h.id = i.hackathon_id
  where h.id = workspace and h.user_id = auth.uid()
    and i.status = 'pending' and i.expires_at > now()
    and (not i.via_post or hacktrack_private.invite_sent(i.id, i.email))
  order by i.created_at desc;
$$;
revoke all on function public.pending_team_invites(uuid) from public, anon;
grant execute on function public.pending_team_invites(uuid) to authenticated;

-- Use the identical event and visibility checks for browsing and sending.
-- The API only serializes "card". Resolve an address only for a targeted owner request.
create or replace function public.teammate_posts(workspace uuid, viewer uuid, target_post uuid default null)
returns table(card jsonb, recipient text)
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'skills', coalesce(p.skills, '{}'), 'looking_for', coalesce(p.looking_for, '{}'),
    'message', p.message, 'discord_handle', p.discord_handle, 'twitter_handle', p.twitter_handle,
    'created_at', p.created_at, 'is_active', p.is_active, 'is_own', p.user_id = viewer,
    'display_name', left(coalesce(nullif(u.raw_user_meta_data->>'full_name',''),
                                 nullif(u.raw_user_meta_data->>'name',''), 'Teammate'),120),
    'invite_status', case
      when p.user_id = viewer then 'own'
      when h.user_id <> viewer then 'owner_only'
      when exists (select 1 from public.team_members m where m.hackathon_id = h.id
                   and (m.member_user_id = u.id or lower(m.email) = lower(u.email))) then 'member'
      when u.email_confirmed_at is null or u.email is null then 'unavailable'
      when exists (select 1 from public.team_invites i where i.hackathon_id = h.id
                   and lower(i.email) = lower(u.email) and i.status = 'pending' and i.expires_at > now()
                   and hacktrack_private.invite_sent(i.id, i.email)) then 'pending'
      when h.team_size_max > 0 and (select count(*) from public.team_members m where m.hackathon_id = h.id)
           >= h.team_size_max then 'full'
      else 'available' end
  ), case when target_post is not null and h.user_id = viewer then lower(u.email) end
  from public.hackathons h
  join public.hackathons source on (
    case when nullif(trim(h.url),'') is null or nullif(trim(source.url),'') is null
         then h.name = source.name
         else rtrim(trim(h.url),'/') = rtrim(trim(source.url),'/') end
  )
  join public.lft_posts p on p.hackathon_id = source.id
  join auth.users u on u.id = p.user_id
  where h.id = workspace and p.is_active and (target_post is null or p.id = target_post)
    and (h.user_id = viewer or (target_post is null and exists (
      select 1 from public.team_members m where m.hackathon_id = h.id and m.member_user_id = viewer
    )))
  order by p.created_at desc;
$$;
revoke all on function public.teammate_posts(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.teammate_posts(uuid,uuid,uuid) to service_role;
commit;
