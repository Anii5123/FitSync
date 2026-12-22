-- =====================================================================
-- FitSync — Migration 0001: Phase 1.1 Foundation, Auth & Multi-Tenancy
-- =====================================================================
-- Run this in Supabase SQL Editor or via `supabase db push`.
-- Global conventions:
--   - UUID primary keys
--   - UTC timestamptz timestamps
--   - Nullable organization_id ready for MVP 3 gym SaaS
--   - Row Level Security (RLS) enabled on EVERY table
-- =====================================================================

-- Enable UUID helper (already enabled on Supabase by default)
create extension if not exists "pgcrypto";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. Roles enum
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum (
      'USER',
      'COACH',
      'GYM_ADMIN',
      'PLATFORM_ADMIN'
    );
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Organizations (dormant in MVP 1-2; active for MVP 3 gym SaaS)
-- ---------------------------------------------------------------------
create table if not exists public.organizations (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  slug        text not null unique,
  logo_url    text,
  theme_json  jsonb not null default '{}'::jsonb,
  status      text not null default 'active' check (status in ('active', 'suspended', 'archived')),
  created_at  timestamptz not null default timezone('utc', now()),
  updated_at  timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_organizations_updated_at on public.organizations;
create trigger trg_organizations_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

alter table public.organizations enable row level security;

-- ---------------------------------------------------------------------
-- 3. Profiles (1:1 extension of auth.users)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  username        text unique check (username is null or (char_length(username) between 3 and 30 and username ~ '^[a-z0-9_]+$')),
  full_name       text not null default '',
  dob             date,
  gender          text check (gender is null or gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  timezone        text not null default 'Asia/Kolkata',
  unit_prefs_json jsonb not null default '{"weight":"kg","height":"cm","circumference":"in","water":"ml"}'::jsonb,
  role            public.user_role not null default 'USER',
  organization_id uuid references public.organizations (id) on delete set null,
  onboarding_done boolean not null default false,
  created_at      timestamptz not null default timezone('utc', now()),
  updated_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_organization_id on public.profiles (organization_id);
create index if not exists idx_profiles_username on public.profiles (username);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

-- Personal users have organization_id = null; org members can only view their own org
drop policy if exists "organizations_select_own" on public.organizations;
create policy "organizations_select_own"
  on public.organizations
  for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.organization_id = organizations.id
    )
  );

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  with check (auth.uid() = id and role = 'USER' and organization_id is null);

-- Prevent users from self-escalating role or hijacking organization_id
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and organization_id is not distinct from (select p.organization_id from public.profiles p where p.id = auth.uid())
  );

-- ---------------------------------------------------------------------
-- 4. User Consents (audit log for privacy / health data consents)
-- ---------------------------------------------------------------------
create table if not exists public.user_consents (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  consent_type text not null,
  version      text not null default '1.0',
  granted_at   timestamptz not null default timezone('utc', now()),
  revoked_at   timestamptz,
  created_at   timestamptz not null default timezone('utc', now())
);

create index if not exists idx_user_consents_user_id on public.user_consents (user_id);

alter table public.user_consents enable row level security;

drop policy if exists "user_consents_select_own" on public.user_consents;
create policy "user_consents_select_own"
  on public.user_consents
  for select
  using (auth.uid() = user_id);

drop policy if exists "user_consents_insert_own" on public.user_consents;
create policy "user_consents_insert_own"
  on public.user_consents
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "user_consents_update_own" on public.user_consents;
create policy "user_consents_update_own"
  on public.user_consents
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 5. Auto-create profile row when a new auth.users record is created
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_username  text;
begin
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  v_username := nullif(lower(regexp_replace(coalesce(new.raw_user_meta_data ->> 'username', ''), '[^a-z0-9_]', '', 'g')), '');

  insert into public.profiles (id, full_name, username)
  values (new.id, v_full_name, v_username)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
