-- =====================================================================
-- FitSync — Migration 0017: MVP 3 Phase 3.1 Multi-Tenancy & RBAC
-- =====================================================================
-- Run in Supabase SQL Editor after 0016_polish_and_ai_cache.sql.
-- Activates `organizations` multi-tenancy with strict cross-tenant
-- isolation (Gym A can NEVER read or modify Gym B).
-- Personal users (organization_id = null) remain completely unaffected.
-- Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Recursion-Safe Role & Org Helpers
-- ---------------------------------------------------------------------
create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.role = 'PLATFORM_ADMIN' from public.profiles p where p.id = auth.uid()), false);
$$;

create or replace function public.is_gym_admin_of(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'PLATFORM_ADMIN'
        or (p.role = 'GYM_ADMIN' and p.organization_id = target_org_id)
      )
  );
$$;

grant execute on function public.is_platform_admin() to authenticated;
grant execute on function public.is_gym_admin_of(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 2. Strengthen Organizations & Profiles RLS for Multi-Tenancy
-- ---------------------------------------------------------------------
drop policy if exists "organizations_select_own" on public.organizations;
create policy "organizations_select_own"
  on public.organizations for select
  using (
    id = public.current_user_org_id()
    or public.is_platform_admin()
  );

drop policy if exists "organizations_update_admin" on public.organizations;
create policy "organizations_update_admin"
  on public.organizations for update
  using (public.is_gym_admin_of(id))
  with check (public.is_gym_admin_of(id));

grant select, update on table public.organizations to authenticated;

-- Staff (COACH / GYM_ADMIN) can view basic profiles strictly in their own org.
-- Personal health tables (weight/waist/meals/photos) remain PRIVATE to each user!
drop policy if exists "profiles_select_same_org_staff" on public.profiles;
create policy "profiles_select_same_org_staff"
  on public.profiles for select
  using (
    public.is_platform_admin()
    or (
      organization_id is not null
      and organization_id = public.current_user_org_id()
      and public.current_user_role() in ('COACH', 'GYM_ADMIN')
    )
  );

-- ---------------------------------------------------------------------
-- 3. Gym Invite Links (`org_invites`)
-- ---------------------------------------------------------------------
create table if not exists public.org_invites (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  code            text not null unique,
  invited_role    public.user_role not null default 'USER'
    check (invited_role in ('USER', 'COACH', 'GYM_ADMIN')),
  max_uses        integer not null default 25 check (max_uses between 1 and 1000),
  uses_count      integer not null default 0 check (uses_count >= 0),
  expires_at      timestamptz,
  is_active       boolean not null default true,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_org_invites_org_id on public.org_invites (organization_id, created_at desc);

alter table public.org_invites enable row level security;

drop policy if exists "org_invites_admin_all" on public.org_invites;
create policy "org_invites_admin_all"
  on public.org_invites for all
  using (public.is_gym_admin_of(organization_id))
  with check (public.is_gym_admin_of(organization_id));

grant select, insert, update, delete on table public.org_invites to authenticated;

-- ---------------------------------------------------------------------
-- 4. Atomic Multi-Tenant SECURITY DEFINER RPCs
-- ---------------------------------------------------------------------

-- Create a gym/studio organization and promote caller to GYM_ADMIN atomically
create or replace function public.create_organization(org_name text, org_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_clean_name text := trim(coalesce(org_name, ''));
  v_clean_slug text := lower(regexp_replace(trim(coalesce(org_slug, '')), '[^a-z0-9-]', '-', 'g'));
  v_existing_org uuid;
  v_is_platform boolean;
  v_org_id uuid;
begin
  if v_me is null then
    return jsonb_build_object('ok', false, 'error', 'Authentication required.');
  end if;
  if char_length(v_clean_name) < 2 or char_length(v_clean_name) > 80 then
    return jsonb_build_object('ok', false, 'error', 'Organization name must be 2–80 characters.');
  end if;
  if char_length(v_clean_slug) < 2 or char_length(v_clean_slug) > 50 then
    return jsonb_build_object('ok', false, 'error', 'Organization slug must be 2–50 characters.');
  end if;

  select organization_id, (role = 'PLATFORM_ADMIN')
    into v_existing_org, v_is_platform
  from public.profiles where id = v_me;

  if v_existing_org is not null and not coalesce(v_is_platform, false) then
    return jsonb_build_object('ok', false, 'error', 'Leave your current organization before creating a new one.');
  end if;

  insert into public.organizations (name, slug, status)
  values (v_clean_name, v_clean_slug, 'active')
  returning id into v_org_id;

  if not coalesce(v_is_platform, false) then
    update public.profiles
      set organization_id = v_org_id,
          role = 'GYM_ADMIN'
      where id = v_me;
  end if;

  return jsonb_build_object('ok', true, 'organization_id', v_org_id, 'name', v_clean_name, 'slug', v_clean_slug);
exception
  when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'That URL slug is already taken. Try another name.');
end;
$$;

-- Safe public invite preview (reveals ONLY gym name, slug, role, validity)
create or replace function public.get_invite_preview(code_text text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_row record;
begin
  select
    oi.code, oi.invited_role, oi.max_uses, oi.uses_count, oi.expires_at, oi.is_active,
    o.name as org_name, o.slug as org_slug, o.status as org_status
  into v_row
  from public.org_invites oi
  join public.organizations o on o.id = oi.organization_id
  where upper(oi.code) = upper(trim(coalesce(code_text, '')))
  limit 1;

  if v_row.code is null then
    return jsonb_build_object('valid', false, 'reason', 'Invite link not found.');
  end if;
  if not v_row.is_active or v_row.org_status <> 'active' then
    return jsonb_build_object('valid', false, 'reason', 'This invite link has been deactivated.');
  end if;
  if v_row.expires_at is not null and v_row.expires_at < now() then
    return jsonb_build_object('valid', false, 'reason', 'This invite link has expired.');
  end if;
  if v_row.uses_count >= v_row.max_uses then
    return jsonb_build_object('valid', false, 'reason', 'This invite link has reached its member limit.');
  end if;

  return jsonb_build_object(
    'valid', true,
    'org_name', v_row.org_name,
    'org_slug', v_row.org_slug,
    'invited_role', v_row.invited_role
  );
end;
$$;

-- Accept an organization invite atomically (enforces single-use count & prevents downgrade of PLATFORM_ADMIN)
create or replace function public.accept_org_invite(code_text text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_inv record;
  v_org_name text;
  v_cur_role public.user_role;
  v_cur_org uuid;
  v_next_role public.user_role;
begin
  if v_me is null then
    return jsonb_build_object('ok', false, 'error', 'Please sign in first.');
  end if;

  select * into v_inv
  from public.org_invites
  where upper(code) = upper(trim(coalesce(code_text, '')))
  for update;

  if v_inv.id is null or not v_inv.is_active then
    return jsonb_build_object('ok', false, 'error', 'Invalid or inactive invite code.');
  end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'This invite link has expired.');
  end if;
  if v_inv.uses_count >= v_inv.max_uses then
    return jsonb_build_object('ok', false, 'error', 'This invite link has reached its limit.');
  end if;

  select name into v_org_name from public.organizations where id = v_inv.organization_id and status = 'active';
  if v_org_name is null then
    return jsonb_build_object('ok', false, 'error', 'Organization is no longer active.');
  end if;

  select role, organization_id into v_cur_role, v_cur_org from public.profiles where id = v_me;

  if v_cur_org = v_inv.organization_id then
    return jsonb_build_object('ok', true, 'org_name', v_org_name, 'already_member', true);
  end if;

  -- Never downgrade PLATFORM_ADMIN; otherwise apply invited role
  if v_cur_role = 'PLATFORM_ADMIN' then
    v_next_role := 'PLATFORM_ADMIN';
  else
    v_next_role := v_inv.invited_role;
  end if;

  update public.profiles
    set organization_id = v_inv.organization_id,
        role = v_next_role
    where id = v_me;

  update public.org_invites
    set uses_count = uses_count + 1
    where id = v_inv.id;

  return jsonb_build_object('ok', true, 'org_name', v_org_name, 'role', v_next_role);
end;
$$;

-- Roster strictly scoped to caller's own org (and staff roles only)
create or replace function public.get_my_org_members()
returns table (
  user_id uuid,
  full_name text,
  username text,
  role public.user_role,
  onboarding_done boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_org uuid := public.current_user_org_id();
  v_role public.user_role := public.current_user_role();
begin
  if v_org is null or v_role not in ('COACH', 'GYM_ADMIN', 'PLATFORM_ADMIN') then
    return;
  end if;

  return query
  select p.id, p.full_name, p.username, p.role, p.onboarding_done, p.created_at
  from public.profiles p
  where p.organization_id = v_org
  order by p.role desc, p.full_name asc;
end;
$$;

-- Update a member's role strictly inside caller's own org (blocks PLATFORM_ADMIN escalation)
create or replace function public.update_org_member_role(
  target_user_id uuid,
  new_role public.user_role
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_my_org uuid := public.current_user_org_id();
  v_my_role public.user_role := public.current_user_role();
  v_target_org uuid;
  v_target_role public.user_role;
begin
  if v_my_role not in ('GYM_ADMIN', 'PLATFORM_ADMIN') then
    return jsonb_build_object('ok', false, 'error', 'Only Gym Admins can change member roles.');
  end if;
  if new_role = 'PLATFORM_ADMIN' then
    return jsonb_build_object('ok', false, 'error', 'Cannot assign PLATFORM_ADMIN via organization panel.');
  end if;
  if target_user_id = v_me then
    return jsonb_build_object('ok', false, 'error', 'You cannot change your own role here.');
  end if;

  select organization_id, role into v_target_org, v_target_role
  from public.profiles where id = target_user_id;

  if v_target_org is null or (v_my_role <> 'PLATFORM_ADMIN' and v_target_org <> v_my_org) then
    return jsonb_build_object('ok', false, 'error', 'Member not found in your organization.');
  end if;
  if v_target_role = 'PLATFORM_ADMIN' then
    return jsonb_build_object('ok', false, 'error', 'Cannot modify a platform administrator.');
  end if;

  update public.profiles set role = new_role where id = target_user_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- Detach member from org (keeps all personal fitness history intact!)
create or replace function public.remove_org_member(target_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_my_org uuid := public.current_user_org_id();
  v_my_role public.user_role := public.current_user_role();
  v_target_org uuid;
  v_target_role public.user_role;
begin
  select organization_id, role into v_target_org, v_target_role
  from public.profiles where id = target_user_id;

  -- Self-leave is always allowed (unless PLATFORM_ADMIN keeps role)
  if target_user_id = v_me then
    update public.profiles
      set organization_id = null,
          role = case when v_target_role = 'PLATFORM_ADMIN' then 'PLATFORM_ADMIN'::public.user_role else 'USER'::public.user_role end
      where id = v_me;
    return jsonb_build_object('ok', true, 'left', true);
  end if;

  if v_my_role not in ('GYM_ADMIN', 'PLATFORM_ADMIN') then
    return jsonb_build_object('ok', false, 'error', 'Only Gym Admins can remove members.');
  end if;
  if v_target_org is null or (v_my_role <> 'PLATFORM_ADMIN' and v_target_org <> v_my_org) then
    return jsonb_build_object('ok', false, 'error', 'Member not found in your organization.');
  end if;
  if v_target_role = 'PLATFORM_ADMIN' then
    return jsonb_build_object('ok', false, 'error', 'Cannot remove a platform administrator.');
  end if;

  update public.profiles
    set organization_id = null,
        role = 'USER'
    where id = target_user_id;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.create_organization(text, text) to authenticated;
grant execute on function public.get_invite_preview(text) to anon, authenticated;
grant execute on function public.accept_org_invite(text) to authenticated;
grant execute on function public.get_my_org_members() to authenticated;
grant execute on function public.update_org_member_role(uuid, public.user_role) to authenticated;
grant execute on function public.remove_org_member(uuid) to authenticated;
