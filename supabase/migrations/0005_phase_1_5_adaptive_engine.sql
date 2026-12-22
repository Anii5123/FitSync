-- =====================================================================
-- FitSync — Migration 0005: Phase 1.5 Adaptive Rule Engine
-- =====================================================================
-- Run in Supabase SQL Editor after 0004_phase_1_4_workouts.sql.
-- Stores explainable, auditable, user-approved recommendations.
-- RLS enabled on EVERY table.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Recommendations
-- ---------------------------------------------------------------------
create table if not exists public.recommendations (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users (id) on delete cascade,
  organization_id      uuid references public.organizations (id) on delete set null,
  local_date           date not null,
  rule_code            text not null check (
    rule_code in (
      'MISSED_MEAL',
      'LOW_PROTEIN',
      'SHORT_WORKOUT',
      'EQUIPMENT_SWAP',
      'POOR_SLEEP',
      'LOW_STEPS',
      'WEIGHT_PLATEAU'
    )
  ),
  trigger_summary      text not null,
  explanation          text not null,
  proposed_action_json jsonb not null default '{}'::jsonb,
  status               text not null default 'pending' check (status in ('pending', 'accepted', 'dismissed')),
  origin               text not null default 'rule' check (origin in ('rule', 'ai_explained')),
  resolved_at          timestamptz,
  created_at           timestamptz not null default timezone('utc', now()),
  updated_at           timestamptz not null default timezone('utc', now())
);

create index if not exists idx_recommendations_user_date
  on public.recommendations (user_id, local_date desc, created_at desc);

create index if not exists idx_recommendations_user_status
  on public.recommendations (user_id, status);

drop trigger if exists trg_recommendations_updated_at on public.recommendations;
create trigger trg_recommendations_updated_at
  before update on public.recommendations
  for each row execute function public.set_updated_at();

alter table public.recommendations enable row level security;

drop policy if exists "recommendations_all_own" on public.recommendations;
create policy "recommendations_all_own"
  on public.recommendations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 2. Recommendation Actions (immutable audit log of user decisions)
-- ---------------------------------------------------------------------
create table if not exists public.recommendation_actions (
  id                uuid primary key default gen_random_uuid(),
  recommendation_id uuid not null references public.recommendations (id) on delete cascade,
  user_id           uuid not null references auth.users (id) on delete cascade,
  action_taken      text not null check (action_taken in ('accepted', 'dismissed')),
  applied_diff_json jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default timezone('utc', now())
);

create index if not exists idx_recommendation_actions_rec_id
  on public.recommendation_actions (recommendation_id);

alter table public.recommendation_actions enable row level security;

drop policy if exists "recommendation_actions_select_own" on public.recommendation_actions;
create policy "recommendation_actions_select_own"
  on public.recommendation_actions for select
  using (auth.uid() = user_id);

drop policy if exists "recommendation_actions_insert_own" on public.recommendation_actions;
create policy "recommendation_actions_insert_own"
  on public.recommendation_actions for insert
  with check (auth.uid() = user_id);
