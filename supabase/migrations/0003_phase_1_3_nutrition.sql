-- =====================================================================
-- FitSync — Migration 0003: Phase 1.3 Nutrition & Indian Food Database
-- =====================================================================
-- Run this in Supabase SQL Editor after 0002_phase_1_2_onboarding_baseline.sql.
-- Next, run supabase/seed/001_indian_foods.sql to populate 160+ staples.
-- Conventions:
--   - UUID primary keys, UTC timestamptz, user-local local_date
--   - Dated/versioned nutrition_targets (past reports never shift!)
--   - Historical meal_log_items store macro/name snapshots
--   - RLS enabled on EVERY table; tables declared before cross-table policies
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Food Items (global seeds have owner_id = null; custom foods owned)
-- ---------------------------------------------------------------------
create table if not exists public.food_items (
  id                uuid primary key default gen_random_uuid(),
  slug              text unique,
  owner_id          uuid references auth.users (id) on delete cascade,
  organization_id   uuid references public.organizations (id) on delete set null,
  name              text not null,
  category          text not null default 'other',
  diet_type         text not null default 'vegetarian' check (diet_type in ('vegetarian', 'eggetarian', 'non_vegetarian')),
  calories_per_100g numeric(7,2) not null check (calories_per_100g >= 0),
  protein_g         numeric(6,2) not null default 0 check (protein_g >= 0),
  carbs_g           numeric(6,2) not null default 0 check (carbs_g >= 0),
  fat_g             numeric(6,2) not null default 0 check (fat_g >= 0),
  fiber_g           numeric(6,2) not null default 0 check (fiber_g >= 0),
  is_indian_staple  boolean not null default true,
  created_at        timestamptz not null default timezone('utc', now()),
  updated_at        timestamptz not null default timezone('utc', now())
);

create index if not exists idx_food_items_name on public.food_items using gin (to_tsvector('english', name));
create index if not exists idx_food_items_category on public.food_items (category);
create index if not exists idx_food_items_owner on public.food_items (owner_id);

drop trigger if exists trg_food_items_updated_at on public.food_items;
create trigger trg_food_items_updated_at
  before update on public.food_items
  for each row execute function public.set_updated_at();

alter table public.food_items enable row level security;

drop policy if exists "food_items_select_visible" on public.food_items;
create policy "food_items_select_visible"
  on public.food_items for select
  using (owner_id is null or auth.uid() = owner_id);

drop policy if exists "food_items_insert_own" on public.food_items;
create policy "food_items_insert_own"
  on public.food_items for insert
  with check (auth.uid() = owner_id);

drop policy if exists "food_items_update_own" on public.food_items;
create policy "food_items_update_own"
  on public.food_items for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "food_items_delete_own" on public.food_items;
create policy "food_items_delete_own"
  on public.food_items for delete
  using (auth.uid() = owner_id);

-- ---------------------------------------------------------------------
-- 2. Food Servings (katori, roti, tbsp, piece, cup, glass, g)
-- ---------------------------------------------------------------------
create table if not exists public.food_servings (
  id           uuid primary key default gen_random_uuid(),
  food_id      uuid not null references public.food_items (id) on delete cascade,
  serving_name text not null,
  grams        numeric(7,2) not null check (grams > 0),
  is_default   boolean not null default false,
  unique (food_id, serving_name)
);

create index if not exists idx_food_servings_food_id on public.food_servings (food_id);

alter table public.food_servings enable row level security;

drop policy if exists "food_servings_select_visible" on public.food_servings;
create policy "food_servings_select_visible"
  on public.food_servings for select
  using (
    exists (
      select 1 from public.food_items fi
      where fi.id = food_servings.food_id
        and (fi.owner_id is null or fi.owner_id = auth.uid())
    )
  );

drop policy if exists "food_servings_insert_own" on public.food_servings;
create policy "food_servings_insert_own"
  on public.food_servings for insert
  with check (
    exists (
      select 1 from public.food_items fi
      where fi.id = food_servings.food_id
        and fi.owner_id = auth.uid()
    )
  );

drop policy if exists "food_servings_delete_own" on public.food_servings;
create policy "food_servings_delete_own"
  on public.food_servings for delete
  using (
    exists (
      select 1 from public.food_items fi
      where fi.id = food_servings.food_id
        and fi.owner_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- 3. Dated / Versioned Nutrition Targets
-- ---------------------------------------------------------------------
create table if not exists public.nutrition_targets (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  effective_from  date not null,
  effective_to    date,
  calories        integer not null check (calories between 1000 and 8000),
  protein_g       numeric(6,1) not null check (protein_g >= 20),
  carbs_g         numeric(6,1) not null check (carbs_g >= 0),
  fat_g           numeric(6,1) not null check (fat_g >= 15),
  created_at      timestamptz not null default timezone('utc', now()),
  check (effective_to is null or effective_to >= effective_from)
);

create index if not exists idx_nutrition_targets_user_dates
  on public.nutrition_targets (user_id, effective_from desc, created_at desc);

alter table public.nutrition_targets enable row level security;

drop policy if exists "nutrition_targets_select_own" on public.nutrition_targets;
create policy "nutrition_targets_select_own"
  on public.nutrition_targets for select
  using (auth.uid() = user_id);

drop policy if exists "nutrition_targets_insert_own" on public.nutrition_targets;
create policy "nutrition_targets_insert_own"
  on public.nutrition_targets for insert
  with check (auth.uid() = user_id);

drop policy if exists "nutrition_targets_update_own" on public.nutrition_targets;
create policy "nutrition_targets_update_own"
  on public.nutrition_targets for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 4. Meal Plans & Meal Plan Items
-- ---------------------------------------------------------------------
create table if not exists public.meal_plans (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  name            text not null default 'Daily Meal Plan',
  is_active       boolean not null default true,
  created_at      timestamptz not null default timezone('utc', now()),
  updated_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_meal_plans_user_active on public.meal_plans (user_id, is_active);

drop trigger if exists trg_meal_plans_updated_at on public.meal_plans;
create trigger trg_meal_plans_updated_at
  before update on public.meal_plans
  for each row execute function public.set_updated_at();

alter table public.meal_plans enable row level security;

drop policy if exists "meal_plans_all_own" on public.meal_plans;
create policy "meal_plans_all_own"
  on public.meal_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.meal_plan_items (
  id             uuid primary key default gen_random_uuid(),
  plan_id        uuid not null references public.meal_plans (id) on delete cascade,
  meal_type      text not null check (meal_type in ('breakfast', 'lunch', 'snack', 'dinner')),
  scheduled_time text not null default '08:30',
  food_id        uuid not null references public.food_items (id) on delete cascade,
  serving_id     uuid references public.food_servings (id) on delete set null,
  quantity       numeric(6,2) not null default 1 check (quantity > 0),
  sort_order     integer not null default 0,
  created_at     timestamptz not null default timezone('utc', now())
);

create index if not exists idx_meal_plan_items_plan_id on public.meal_plan_items (plan_id, meal_type);

alter table public.meal_plan_items enable row level security;

drop policy if exists "meal_plan_items_all_own" on public.meal_plan_items;
create policy "meal_plan_items_all_own"
  on public.meal_plan_items for all
  using (
    exists (
      select 1 from public.meal_plans mp
      where mp.id = meal_plan_items.plan_id
        and mp.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.meal_plans mp
      where mp.id = meal_plan_items.plan_id
        and mp.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- 5. Saved Meal Combos (1-tap fast logging)
-- ---------------------------------------------------------------------
create table if not exists public.saved_meals (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  name            text not null,
  meal_type       text not null default 'breakfast' check (meal_type in ('breakfast', 'lunch', 'snack', 'dinner')),
  items_json      jsonb not null default '[]'::jsonb,
  total_calories  integer not null default 0,
  total_protein_g numeric(6,1) not null default 0,
  created_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_saved_meals_user_id on public.saved_meals (user_id);

alter table public.saved_meals enable row level security;

drop policy if exists "saved_meals_all_own" on public.saved_meals;
create policy "saved_meals_all_own"
  on public.saved_meals for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 6. Meal Logs & Meal Log Items (with macro snapshots!)
-- ---------------------------------------------------------------------
create table if not exists public.meal_logs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  local_date      date not null,
  meal_type       text not null check (meal_type in ('breakfast', 'lunch', 'snack', 'dinner')),
  status          text not null default 'completed' check (status in ('planned', 'completed', 'skipped', 'delayed', 'adjusted')),
  source          text not null default 'manual' check (source in ('manual', 'plan', 'combo', 'copy', 'ai_parsed')),
  note            text not null default '',
  logged_at       timestamptz not null default timezone('utc', now()),
  created_at      timestamptz not null default timezone('utc', now()),
  updated_at      timestamptz not null default timezone('utc', now()),
  unique (user_id, local_date, meal_type)
);

create index if not exists idx_meal_logs_user_date on public.meal_logs (user_id, local_date desc);

drop trigger if exists trg_meal_logs_updated_at on public.meal_logs;
create trigger trg_meal_logs_updated_at
  before update on public.meal_logs
  for each row execute function public.set_updated_at();

alter table public.meal_logs enable row level security;

drop policy if exists "meal_logs_all_own" on public.meal_logs;
create policy "meal_logs_all_own"
  on public.meal_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.meal_log_items (
  id                    uuid primary key default gen_random_uuid(),
  meal_log_id           uuid not null references public.meal_logs (id) on delete cascade,
  food_id               uuid references public.food_items (id) on delete set null,
  food_name_snapshot    text not null,
  serving_name_snapshot text not null,
  grams                 numeric(7,2) not null check (grams > 0),
  quantity              numeric(6,2) not null default 1 check (quantity > 0),
  calories              numeric(7,1) not null check (calories >= 0),
  protein_g             numeric(6,1) not null default 0,
  carbs_g               numeric(6,1) not null default 0,
  fat_g                 numeric(6,1) not null default 0,
  created_at            timestamptz not null default timezone('utc', now())
);

create index if not exists idx_meal_log_items_log_id on public.meal_log_items (meal_log_id);

alter table public.meal_log_items enable row level security;

drop policy if exists "meal_log_items_all_own" on public.meal_log_items;
create policy "meal_log_items_all_own"
  on public.meal_log_items for all
  using (
    exists (
      select 1 from public.meal_logs ml
      where ml.id = meal_log_items.meal_log_id
        and ml.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.meal_logs ml
      where ml.id = meal_log_items.meal_log_id
        and ml.user_id = auth.uid()
    )
  );
