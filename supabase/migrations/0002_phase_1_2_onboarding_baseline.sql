-- =====================================================================
-- FitSync — Migration 0002: Phase 1.2 Onboarding & Fitness Baseline
-- =====================================================================
-- Run this in Supabase SQL Editor after 0001_phase_1_1_foundation.sql.
-- Conventions:
--   - UUID primary keys
--   - UTC timestamptz timestamps + user-local dates (local_date)
--   - Canonical metric units (kg, cm) — UI converts lb/in at display edge
--   - Append-only fitness_baselines (never overwrite original baseline!)
--   - RLS enabled on EVERY table
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Fitness Profiles (1:1 current preferences & equipment context)
-- ---------------------------------------------------------------------
create table if not exists public.fitness_profiles (
  user_id             uuid primary key references auth.users (id) on delete cascade,
  organization_id     uuid references public.organizations (id) on delete set null,
  height_cm           numeric(5,2) not null check (height_cm between 80 and 260),
  goal_type           text not null check (goal_type in ('fat_loss', 'muscle_gain', 'recomposition', 'maintenance')),
  activity_level      text not null check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  experience          text not null check (experience in ('beginner', 'intermediate', 'advanced')),
  workout_location    text not null check (workout_location in ('home', 'gym', 'both')),
  equipment_json      jsonb not null default '[]'::jsonb,
  diet_type           text not null check (diet_type in ('vegetarian', 'eggetarian', 'non_vegetarian')),
  allergies_json      jsonb not null default '[]'::jsonb,
  diet_notes          text not null default '',
  work_hours_json     jsonb not null default '{}'::jsonb,
  sleep_schedule_json jsonb not null default '{}'::jsonb,
  daily_steps_target  integer not null default 8000 check (daily_steps_target between 1000 and 50000),
  workouts_per_week   integer not null default 4 check (workouts_per_week between 1 and 7),
  created_at          timestamptz not null default timezone('utc', now()),
  updated_at          timestamptz not null default timezone('utc', now())
);

create index if not exists idx_fitness_profiles_org_id on public.fitness_profiles (organization_id);

drop trigger if exists trg_fitness_profiles_updated_at on public.fitness_profiles;
create trigger trg_fitness_profiles_updated_at
  before update on public.fitness_profiles
  for each row execute function public.set_updated_at();

alter table public.fitness_profiles enable row level security;

drop policy if exists "fitness_profiles_select_own" on public.fitness_profiles;
create policy "fitness_profiles_select_own"
  on public.fitness_profiles for select
  using (auth.uid() = user_id);

drop policy if exists "fitness_profiles_insert_own" on public.fitness_profiles;
create policy "fitness_profiles_insert_own"
  on public.fitness_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "fitness_profiles_update_own" on public.fitness_profiles;
create policy "fitness_profiles_update_own"
  on public.fitness_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 2. Fitness Baselines (append-only snapshots — preserve history!)
-- ---------------------------------------------------------------------
create table if not exists public.fitness_baselines (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references auth.users (id) on delete cascade,
  organization_id         uuid references public.organizations (id) on delete set null,
  label                   text not null default 'Initial Baseline',
  start_date              date not null,
  starting_weight_kg      numeric(6,2) not null check (starting_weight_kg between 20 and 350),
  starting_waist_cm       numeric(5,2) check (starting_waist_cm is null or starting_waist_cm between 30 and 220),
  target_weight_kg        numeric(6,2) not null check (target_weight_kg between 20 and 350),
  daily_steps_target      integer not null default 8000 check (daily_steps_target between 1000 and 50000),
  workouts_per_week       integer not null default 4 check (workouts_per_week between 1 and 7),
  equipment_snapshot_json jsonb not null default '[]'::jsonb,
  notes                   text not null default '',
  created_at              timestamptz not null default timezone('utc', now())
);

create index if not exists idx_fitness_baselines_user_date on public.fitness_baselines (user_id, start_date desc, created_at desc);

alter table public.fitness_baselines enable row level security;

-- Deliberately no UPDATE policy so baselines remain immutable historical snapshots
drop policy if exists "fitness_baselines_select_own" on public.fitness_baselines;
create policy "fitness_baselines_select_own"
  on public.fitness_baselines for select
  using (auth.uid() = user_id);

drop policy if exists "fitness_baselines_insert_own" on public.fitness_baselines;
create policy "fitness_baselines_insert_own"
  on public.fitness_baselines for insert
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 3. Weight Logs (historical body weight records in kg)
-- ---------------------------------------------------------------------
create table if not exists public.weight_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  weight_kg       numeric(6,2) not null check (weight_kg between 20 and 350),
  recorded_at     timestamptz not null default timezone('utc', now()),
  local_date      date not null,
  note            text not null default '',
  created_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_weight_logs_user_date on public.weight_logs (user_id, local_date desc, recorded_at desc);

alter table public.weight_logs enable row level security;

drop policy if exists "weight_logs_select_own" on public.weight_logs;
create policy "weight_logs_select_own"
  on public.weight_logs for select
  using (auth.uid() = user_id);

drop policy if exists "weight_logs_insert_own" on public.weight_logs;
create policy "weight_logs_insert_own"
  on public.weight_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "weight_logs_update_own" on public.weight_logs;
create policy "weight_logs_update_own"
  on public.weight_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "weight_logs_delete_own" on public.weight_logs;
create policy "weight_logs_delete_own"
  on public.weight_logs for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 4. Body Measurements (canonical cm storage)
-- ---------------------------------------------------------------------
create table if not exists public.body_measurements (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  organization_id  uuid references public.organizations (id) on delete set null,
  measurement_type text not null check (measurement_type in ('waist', 'chest', 'hips', 'biceps', 'forearms', 'thighs', 'neck')),
  value_cm         numeric(5,2) not null check (value_cm between 10 and 260),
  measured_at      timestamptz not null default timezone('utc', now()),
  local_date       date not null,
  note             text not null default '',
  created_at       timestamptz not null default timezone('utc', now())
);

create index if not exists idx_body_measurements_user_type_date
  on public.body_measurements (user_id, measurement_type, local_date desc, measured_at desc);

alter table public.body_measurements enable row level security;

drop policy if exists "body_measurements_select_own" on public.body_measurements;
create policy "body_measurements_select_own"
  on public.body_measurements for select
  using (auth.uid() = user_id);

drop policy if exists "body_measurements_insert_own" on public.body_measurements;
create policy "body_measurements_insert_own"
  on public.body_measurements for insert
  with check (auth.uid() = user_id);

drop policy if exists "body_measurements_update_own" on public.body_measurements;
create policy "body_measurements_update_own"
  on public.body_measurements for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "body_measurements_delete_own" on public.body_measurements;
create policy "body_measurements_delete_own"
  on public.body_measurements for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 5. Fitness Goals
-- ---------------------------------------------------------------------
create table if not exists public.fitness_goals (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  goal_type       text not null check (goal_type in ('fat_loss', 'muscle_gain', 'recomposition', 'maintenance', 'target_weight', 'waist_target', 'daily_steps')),
  target_value    numeric(8,2) not null check (target_value > 0),
  unit            text not null,
  deadline        date,
  status          text not null default 'active' check (status in ('active', 'achieved', 'paused', 'cancelled')),
  created_at      timestamptz not null default timezone('utc', now()),
  updated_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_fitness_goals_user_status on public.fitness_goals (user_id, status);

drop trigger if exists trg_fitness_goals_updated_at on public.fitness_goals;
create trigger trg_fitness_goals_updated_at
  before update on public.fitness_goals
  for each row execute function public.set_updated_at();

alter table public.fitness_goals enable row level security;

drop policy if exists "fitness_goals_select_own" on public.fitness_goals;
create policy "fitness_goals_select_own"
  on public.fitness_goals for select
  using (auth.uid() = user_id);

drop policy if exists "fitness_goals_insert_own" on public.fitness_goals;
create policy "fitness_goals_insert_own"
  on public.fitness_goals for insert
  with check (auth.uid() = user_id);

drop policy if exists "fitness_goals_update_own" on public.fitness_goals;
create policy "fitness_goals_update_own"
  on public.fitness_goals for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "fitness_goals_delete_own" on public.fitness_goals;
create policy "fitness_goals_delete_own"
  on public.fitness_goals for delete
  using (auth.uid() = user_id);
