-- =====================================================================
-- FitSync — Migration 0022: Medium & Low MVP 3 Audit Polish
-- =====================================================================
-- Run in Supabase SQL Editor after 0021_mvp3_critical_and_high_fixes.sql.
-- Fixes:
--   1. Strict URL slug regex inside create_organization() (blocks "---").
--   2. Protects org_invites against resetting uses_count or mutating
--      invited_role / code / organization_id on shared invite links.
-- Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Strict slug validation in create_organization()
-- ---------------------------------------------------------------------
create or replace function public.create_organization(org_name text, org_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_clean_name text := trim(coalesce(org_name, ''));
  v_clean_slug text := trim(both '-' from lower(regexp_replace(trim(coalesce(org_slug, '')), '[^a-z0-9-]+', '-', 'g')));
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
  if char_length(v_clean_slug) < 2
     or char_length(v_clean_slug) > 50
     or v_clean_slug !~ '^[a-z0-9][a-z0-9-]*[a-z0-9]$' then
    return jsonb_build_object('ok', false, 'error', 'Slug must start and end with a letter or number (2–50 chars).');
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

-- ---------------------------------------------------------------------
-- 2. Prevent tampering with shared org_invites rows
-- ---------------------------------------------------------------------
create or replace function public.enforce_org_invites_update_guards()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if new.organization_id is distinct from old.organization_id
     or new.code is distinct from old.code
     or new.invited_role is distinct from old.invited_role then
    raise exception 'Cannot modify organization_id, code, or invited_role on an existing invite.';
  end if;

  -- Allow uses_count to increment strictly by +1 (accept_org_invite RPC); never decrease or jump
  if new.uses_count is distinct from old.uses_count and new.uses_count <> (old.uses_count + 1) then
    raise exception 'Cannot manually alter invite uses_count.';
  end if;

  if new.max_uses < new.uses_count then
    raise exception 'max_uses cannot be lower than current uses_count.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_org_invites_update_guards on public.org_invites;
create trigger trg_org_invites_update_guards
  before update on public.org_invites
  for each row execute function public.enforce_org_invites_update_guards();
