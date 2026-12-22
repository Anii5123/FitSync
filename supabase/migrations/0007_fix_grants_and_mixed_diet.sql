-- =====================================================================
-- FitSync — Migration 0007: Fix Table Grants & Add Mixed Diet Option
-- =====================================================================
-- Run this in Supabase SQL Editor!
-- Fixes: "permission denied for table profiles / weight_logs / ..."
--   Note: RLS controls WHICH ROWS a user can access, while Postgres
--   GRANT controls whether the `authenticated` role can access a table
--   at all. All rows remain strictly protected by existing RLS policies.
-- Also adds 'mixed' (Veg + Non-Veg days) to fitness_profiles.diet_type.
-- Safe to re-run (fully idempotent).
-- =====================================================================

-- 1. Schema usage for PostgREST roles
grant usage on schema public to anon, authenticated;

-- 2. Table grants (RLS enforces per-user row ownership on every query!)
grant select, insert, update, delete on table public.profiles to authenticated;
grant select on table public.organizations to authenticated;
grant select, insert, update on table public.user_consents to authenticated;

grant select, insert, update, delete on table public.fitness_profiles to authenticated;
grant select, insert on table public.fitness_baselines to authenticated; -- append-only!
grant select, insert, update, delete on table public.weight_logs to authenticated;
grant select, insert, update, delete on table public.body_measurements to authenticated;
grant select, insert, update, delete on table public.fitness_goals to authenticated;

grant select, insert, update, delete on table public.food_items to authenticated;
grant select, insert, update, delete on table public.food_servings to authenticated;
grant select, insert, update, delete on table public.nutrition_targets to authenticated;
grant select, insert, update, delete on table public.meal_plans to authenticated;
grant select, insert, update, delete on table public.meal_plan_items to authenticated;
grant select, insert, update, delete on table public.saved_meals to authenticated;
grant select, insert, update, delete on table public.meal_logs to authenticated;
grant select, insert, update, delete on table public.meal_log_items to authenticated;

grant select, insert, update, delete on table public.exercises to authenticated;
grant select on table public.exercise_equipment to authenticated;
grant select on table public.exercise_alternatives to authenticated;
grant select, insert, update, delete on table public.workout_plans to authenticated;
grant select, insert, update, delete on table public.workout_days to authenticated;
grant select, insert, update, delete on table public.workout_exercises to authenticated;
grant select, insert, update, delete on table public.workout_sessions to authenticated;
grant select, insert, update, delete on table public.exercise_sets to authenticated;

grant select, insert, update, delete on table public.recommendations to authenticated;
grant select, insert on table public.recommendation_actions to authenticated;

grant select, insert, update, delete on table public.activity_logs to authenticated;
grant select, insert, update, delete on table public.sleep_logs to authenticated;
grant select, insert, update, delete on table public.hydration_logs to authenticated;
grant select, insert, update, delete on table public.daily_summaries to authenticated;

-- Sequence grants (for any serial/identity defaults)
grant usage, select on all sequences in schema public to authenticated;

-- 3. Make profiles UPDATE policy recursion-safe via SECURITY DEFINER helpers
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_org_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id from public.profiles where id = auth.uid();
$$;

grant execute on function public.current_user_role() to authenticated;
grant execute on function public.current_user_org_id() to authenticated;

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = public.current_user_role()
    and organization_id is not distinct from public.current_user_org_id()
  );

-- 4. Allow 'mixed' (traditional flexible Veg + Non-Veg days) diet_type
alter table public.fitness_profiles
  drop constraint if exists fitness_profiles_diet_type_check;

alter table public.fitness_profiles
  add constraint fitness_profiles_diet_type_check
  check (diet_type in ('vegetarian', 'eggetarian', 'non_vegetarian', 'mixed'));

-- 5. Make sure existing auth.users have a matching profile row
insert into public.profiles (id, full_name)
select
  u.id,
  coalesce(
    nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(u.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(u.email, 'user'), '@', 1)
  )
from auth.users u
on conflict (id) do nothing;
