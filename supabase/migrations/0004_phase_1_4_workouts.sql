-- =====================================================================
-- FitSync — Migration 0004: Phase 1.4 Workouts & Gym-to-Home Engine
-- =====================================================================
-- Run in Supabase SQL Editor after 0003_phase_1_3_nutrition.sql.
-- Next, run supabase/seed/002_exercises.sql to populate 66 exercises
-- with movement patterns, Home/Gym equipment tags, and 3 swaps each.
-- Conventions:
--   - UUID primary keys, UTC timestamptz, user-local local_date
--   - Canonical weight storage in kg inside exercise_sets
--   - movement_pattern enables Gym <-> Home strength continuity
--   - RLS enabled on EVERY table
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Exercises (global seeds have owner_id = null; custom owned)
-- ---------------------------------------------------------------------
create table if not exists public.exercises (
  id               uuid primary key default gen_random_uuid(),
  slug             text unique,
  owner_id         uuid references auth.users (id) on delete cascade,
  organization_id  uuid references public.organizations (id) on delete set null,
  name             text not null,
  muscle_group     text not null,
  movement_pattern text not null check (
    movement_pattern in (
      'h_push', 'v_push', 'h_pull', 'v_pull',
      'squat', 'hinge', 'core', 'carry', 'cardio'
    )
  ),
  difficulty       text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  instructions     text not null default '',
  is_compound      boolean not null default false,
  created_at       timestamptz not null default timezone('utc', now()),
  updated_at       timestamptz not null default timezone('utc', now())
);

create index if not exists idx_exercises_pattern on public.exercises (movement_pattern);
create index if not exists idx_exercises_muscle on public.exercises (muscle_group);
create index if not exists idx_exercises_owner on public.exercises (owner_id);

drop trigger if exists trg_exercises_updated_at on public.exercises;
create trigger trg_exercises_updated_at
  before update on public.exercises
  for each row execute function public.set_updated_at();

alter table public.exercises enable row level security;

drop policy if exists "exercises_select_visible" on public.exercises;
create policy "exercises_select_visible"
  on public.exercises for select
  using (owner_id is null or auth.uid() = owner_id);

drop policy if exists "exercises_insert_own" on public.exercises;
create policy "exercises_insert_own"
  on public.exercises for insert
  with check (auth.uid() = owner_id);

drop policy if exists "exercises_update_own" on public.exercises;
create policy "exercises_update_own"
  on public.exercises for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "exercises_delete_own" on public.exercises;
create policy "exercises_delete_own"
  on public.exercises for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------
-- 2. Exercise Equipment Mapping
-- ---------------------------------------------------------------------
create table if not exists public.exercise_equipment (
  exercise_id    uuid not null references public.exercises (id) on delete cascade,
  equipment_type text not null,
  primary key (exercise_id, equipment_type)
);

create index if not exists idx_exercise_equipment_type on public.exercise_equipment (equipment_type);

alter table public.exercise_equipment enable row level security;

drop policy if exists "exercise_equipment_select_visible" on public.exercise_equipment;
create policy "exercise_equipment_select_visible"
  on public.exercise_equipment for select
  using (
    exists (
      select 1 from public.exercises e
      where e.id = exercise_equipment.exercise_id
        and (e.owner_id is null or e.owner_id = auth.uid())
    )
  );

-- ---------------------------------------------------------------------
-- 3. Exercise Alternatives (3 curated swaps per exercise)
-- ---------------------------------------------------------------------
create table if not exists public.exercise_alternatives (
  exercise_id             uuid not null references public.exercises (id) on delete cascade,
  alternative_exercise_id uuid not null references public.exercises (id) on delete cascade,
  rank                    integer not null default 1 check (rank between 1 and 5),
  primary key (exercise_id, alternative_exercise_id),
  check (exercise_id <> alternative_exercise_id)
);

alter table public.exercise_alternatives enable row level security;

drop policy if exists "exercise_alternatives_select_all" on public.exercise_alternatives;
create policy "exercise_alternatives_select_all"
  on public.exercise_alternatives for select
  using (
    exists (
      select 1 from public.exercises e
      where e.id = exercise_alternatives.exercise_id
        and (e.owner_id is null or e.owner_id = auth.uid())
    )
  );

-- ---------------------------------------------------------------------
-- 4. Workout Plans, Days & Exercises
-- ---------------------------------------------------------------------
create table if not exists public.workout_plans (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  name            text not null,
  description     text not null default '',
  is_active       boolean not null default true,
  created_at      timestamptz not null default timezone('utc', now()),
  updated_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_workout_plans_user_active on public.workout_plans (user_id, is_active);

drop trigger if exists trg_workout_plans_updated_at on public.workout_plans;
create trigger trg_workout_plans_updated_at
  before update on public.workout_plans
  for each row execute function public.set_updated_at();

alter table public.workout_plans enable row level security;

drop policy if exists "workout_plans_all_own" on public.workout_plans;
create policy "workout_plans_all_own"
  on public.workout_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.workout_days (
  id                uuid primary key default gen_random_uuid(),
  plan_id           uuid not null references public.workout_plans (id) on delete cascade,
  day_number        integer not null check (day_number between 1 and 14),
  name              text not null,
  estimated_minutes integer not null default 45 check (estimated_minutes between 10 and 180),
  created_at        timestamptz not null default timezone('utc', now())
);

create index if not exists idx_workout_days_plan_id on public.workout_days (plan_id, day_number);

alter table public.workout_days enable row level security;

drop policy if exists "workout_days_all_own" on public.workout_days;
create policy "workout_days_all_own"
  on public.workout_days for all
  using (
    exists (
      select 1 from public.workout_plans wp
      where wp.id = workout_days.plan_id
        and wp.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_plans wp
      where wp.id = workout_days.plan_id
        and wp.user_id = auth.uid()
    )
  );

create table if not exists public.workout_exercises (
  id             uuid primary key default gen_random_uuid(),
  workout_day_id uuid not null references public.workout_days (id) on delete cascade,
  exercise_id    uuid not null references public.exercises (id) on delete cascade,
  sequence       integer not null default 1,
  target_sets    integer not null default 3 check (target_sets between 1 and 12),
  target_reps    text not null default '8-12',
  rest_seconds   integer not null default 75 check (rest_seconds between 15 and 300),
  notes          text not null default '',
  created_at     timestamptz not null default timezone('utc', now())
);

create index if not exists idx_workout_exercises_day_id on public.workout_exercises (workout_day_id, sequence);

alter table public.workout_exercises enable row level security;

drop policy if exists "workout_exercises_all_own" on public.workout_exercises;
create policy "workout_exercises_all_own"
  on public.workout_exercises for all
  using (
    exists (
      select 1 from public.workout_days wd
      join public.workout_plans wp on wp.id = wd.plan_id
      where wd.id = workout_exercises.workout_day_id
        and wp.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_days wd
      join public.workout_plans wp on wp.id = wd.plan_id
      where wd.id = workout_exercises.workout_day_id
        and wp.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- 5. Workout Sessions & Logged Exercise Sets
-- ---------------------------------------------------------------------
create table if not exists public.workout_sessions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  organization_id   uuid references public.organizations (id) on delete set null,
  workout_day_id    uuid references public.workout_days (id) on delete set null,
  title             text not null default 'Workout Session',
  local_date        date not null,
  started_at        timestamptz not null default timezone('utc', now()),
  completed_at      timestamptz,
  planned_minutes   integer not null default 45,
  actual_minutes    integer,
  was_adapted       boolean not null default false,
  adaptation_reason text not null default '',
  notes             text not null default '',
  created_at        timestamptz not null default timezone('utc', now())
);

create index if not exists idx_workout_sessions_user_date on public.workout_sessions (user_id, local_date desc, started_at desc);

alter table public.workout_sessions enable row level security;

drop policy if exists "workout_sessions_all_own" on public.workout_sessions;
create policy "workout_sessions_all_own"
  on public.workout_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.exercise_sets (
  id                        uuid primary key default gen_random_uuid(),
  session_id                uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id               uuid references public.exercises (id) on delete set null,
  exercise_name_snapshot    text not null,
  movement_pattern_snapshot text not null default 'core',
  set_number                integer not null default 1 check (set_number between 1 and 50),
  reps                      integer not null check (reps between 0 and 500),
  weight_kg                 numeric(6,2) not null default 0 check (weight_kg between 0 and 600),
  rpe                       numeric(3,1) check (rpe is null or rpe between 1 and 10),
  completed_at              timestamptz not null default timezone('utc', now())
);

create index if not exists idx_exercise_sets_session_id on public.exercise_sets (session_id);

alter table public.exercise_sets enable row level security;

drop policy if exists "exercise_sets_all_own" on public.exercise_sets;
create policy "exercise_sets_all_own"
  on public.exercise_sets for all
  using (
    exists (
      select 1 from public.workout_sessions ws
      where ws.id = exercise_sets.session_id
        and ws.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.workout_sessions ws
      where ws.id = exercise_sets.session_id
        and ws.user_id = auth.uid()
    )
  );
