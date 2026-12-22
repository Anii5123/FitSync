-- =====================================================================
-- FitSync — Migration 0006: Phase 1.6 Habits, Steps, Sleep & Rollups
-- =====================================================================
-- Run in Supabase SQL Editor after 0005_phase_1_5_adaptive_engine.sql.
-- Completes MVP 1 schema!
-- Conventions:
--   - UUID primary keys, UTC timestamptz, user-local local_date/sleep_date
--   - activity_logs tracks source ('manual' | 'google_health') +
--     is_manual_override so Phase 2.1 sync never double-counts
--   - RLS enabled on EVERY table
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Activity Logs (manual default; ready for optional Google Health v4)
-- ---------------------------------------------------------------------
create table if not exists public.activity_logs (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users (id) on delete cascade,
  organization_id    uuid references public.organizations (id) on delete set null,
  local_date         date not null,
  steps              integer not null default 0 check (steps between 0 and 150000),
  distance_m         integer not null default 0 check (distance_m >= 0),
  active_minutes     integer not null default 0 check (active_minutes between 0 and 1440),
  source             text not null default 'manual' check (source in ('manual', 'google_health')),
  is_manual_override boolean not null default false,
  synced_at          timestamptz,
  created_at         timestamptz not null default timezone('utc', now()),
  updated_at         timestamptz not null default timezone('utc', now()),
  unique (user_id, local_date)
);

create index if not exists idx_activity_logs_user_date on public.activity_logs (user_id, local_date desc);

drop trigger if exists trg_activity_logs_updated_at on public.activity_logs;
create trigger trg_activity_logs_updated_at
  before update on public.activity_logs
  for each row execute function public.set_updated_at();

alter table public.activity_logs enable row level security;

drop policy if exists "activity_logs_all_own" on public.activity_logs;
create policy "activity_logs_all_own"
  on public.activity_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 2. Sleep Logs (1 record per sleep_date in user timezone)
-- ---------------------------------------------------------------------
create table if not exists public.sleep_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  sleep_date      date not null,
  sleep_minutes   integer not null check (sleep_minutes between 30 and 1200),
  quality_rating  integer check (quality_rating is null or quality_rating between 1 and 5),
  note            text not null default '',
  created_at      timestamptz not null default timezone('utc', now()),
  updated_at      timestamptz not null default timezone('utc', now()),
  unique (user_id, sleep_date)
);

create index if not exists idx_sleep_logs_user_date on public.sleep_logs (user_id, sleep_date desc);

drop trigger if exists trg_sleep_logs_updated_at on public.sleep_logs;
create trigger trg_sleep_logs_updated_at
  before update on public.sleep_logs
  for each row execute function public.set_updated_at();

alter table public.sleep_logs enable row level security;

drop policy if exists "sleep_logs_all_own" on public.sleep_logs;
create policy "sleep_logs_all_own"
  on public.sleep_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 3. Hydration Logs (append water entries throughout the day)
-- ---------------------------------------------------------------------
create table if not exists public.hydration_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  local_date      date not null,
  water_ml        integer not null check (water_ml between 25 and 5000),
  recorded_at     timestamptz not null default timezone('utc', now()),
  created_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_hydration_logs_user_date on public.hydration_logs (user_id, local_date desc);

alter table public.hydration_logs enable row level security;

drop policy if exists "hydration_logs_all_own" on public.hydration_logs;
create policy "hydration_logs_all_own"
  on public.hydration_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 4. Daily Summaries (cached daily habit score & metrics)
-- ---------------------------------------------------------------------
create table if not exists public.daily_summaries (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  local_date      date not null,
  completion_pct  integer not null default 0 check (completion_pct between 0 and 100),
  calories_in     integer not null default 0,
  protein_in      numeric(6,1) not null default 0,
  steps           integer not null default 0,
  workout_done    boolean not null default false,
  sleep_minutes   integer not null default 0,
  water_ml        integer not null default 0,
  updated_at      timestamptz not null default timezone('utc', now()),
  unique (user_id, local_date)
);

create index if not exists idx_daily_summaries_user_date on public.daily_summaries (user_id, local_date desc);

drop trigger if exists trg_daily_summaries_updated_at on public.daily_summaries;
create trigger trg_daily_summaries_updated_at
  before update on public.daily_summaries
  for each row execute function public.set_updated_at();

alter table public.daily_summaries enable row level security;

drop policy if exists "daily_summaries_all_own" on public.daily_summaries;
create policy "daily_summaries_all_own"
  on public.daily_summaries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
