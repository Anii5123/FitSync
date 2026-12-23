-- =====================================================================
-- FitSync — Migration 0019: MVP 3 Phase 3.3 Branding & Admin Panel
-- =====================================================================
-- Run in Supabase SQL Editor after 0018_phase_3_2_coach_workspace.sql.
--   - Immutable `audit_logs` (append-only, org-scoped for GYM_ADMIN).
--   - Global `adaptive_rule_settings` toggles (PLATFORM_ADMIN writable).
--   - Allows PLATFORM_ADMIN to curate global food_items & exercises.
-- Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Immutable Enterprise Audit Logs (no UPDATE / DELETE policies)
-- ---------------------------------------------------------------------
create table if not exists public.audit_logs (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete set null,
  actor_id        uuid references auth.users (id) on delete set null,
  action          text not null check (char_length(action) between 2 and 80),
  target_type     text not null default 'system' check (char_length(target_type) <= 50),
  target_id       text not null default '' check (char_length(target_id) <= 100),
  metadata_json   jsonb not null default '{}'::jsonb,
  created_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audit_logs_org_created on public.audit_logs (organization_id, created_at desc);
create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

alter table public.audit_logs enable row level security;

drop policy if exists "audit_logs_select_admin" on public.audit_logs;
create policy "audit_logs_select_admin"
  on public.audit_logs for select
  using (
    public.is_platform_admin()
    or (
      organization_id is not null
      and public.is_gym_admin_of(organization_id)
    )
  );

drop policy if exists "audit_logs_insert_admin" on public.audit_logs;
create policy "audit_logs_insert_admin"
  on public.audit_logs for insert
  with check (
    actor_id = auth.uid()
    and (
      public.is_platform_admin()
      or (
        organization_id is not null
        and public.is_gym_admin_of(organization_id)
      )
    )
  );

grant select, insert on table public.audit_logs to authenticated;

-- ---------------------------------------------------------------------
-- 2. Global Adaptive Rule Settings (PLATFORM_ADMIN toggles)
-- ---------------------------------------------------------------------
create table if not exists public.adaptive_rule_settings (
  rule_code   text primary key,
  label       text not null,
  description text not null default '',
  enabled     boolean not null default true,
  updated_at  timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_adaptive_rule_settings_updated_at on public.adaptive_rule_settings;
create trigger trg_adaptive_rule_settings_updated_at
  before update on public.adaptive_rule_settings
  for each row execute function public.set_updated_at();

insert into public.adaptive_rule_settings (rule_code, label, description, enabled)
values
  ('MISSED_MEAL', 'Missed Meal Adjuster', 'Guides skipped or delayed meals safely without doubling portions.', true),
  ('LOW_PROTEIN', 'Evening Protein Boost', 'Suggests diet- & allergy-aware protein options when < 70% target.', true),
  ('SHORT_WORKOUT', 'Workout Compressor', 'Compresses long sessions into focused compound blocks.', true),
  ('EQUIPMENT_SWAP', 'Equipment Swap Check', 'Flags exercises incompatible with saved home/gym gear.', true),
  ('POOR_SLEEP', 'Poor Sleep Recovery', 'Suggests lighter RPE / trimmed volume after < 5.5h sleep.', true),
  ('LOW_STEPS', 'Evening Movement Nudge', 'Suggests a short 15–20 min walk when steps trail target.', true),
  ('WEIGHT_PLATEAU', '14-Day Plateau Review', 'Summarizes trends neutrally without auto-cutting calories.', true)
on conflict (rule_code) do nothing;

alter table public.adaptive_rule_settings enable row level security;

drop policy if exists "adaptive_rules_select_all" on public.adaptive_rule_settings;
create policy "adaptive_rules_select_all"
  on public.adaptive_rule_settings for select
  using (true);

drop policy if exists "adaptive_rules_admin_write" on public.adaptive_rule_settings;
create policy "adaptive_rules_admin_write"
  on public.adaptive_rule_settings for all
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

grant select, insert, update on table public.adaptive_rule_settings to authenticated;

-- ---------------------------------------------------------------------
-- 3. Allow PLATFORM_ADMIN to manage global foods & exercises
-- ---------------------------------------------------------------------
drop policy if exists "food_items_platform_admin_all" on public.food_items;
create policy "food_items_platform_admin_all"
  on public.food_items for all
  using (owner_id is null and public.is_platform_admin())
  with check (owner_id is null and public.is_platform_admin());

drop policy if exists "food_servings_platform_admin_all" on public.food_servings;
create policy "food_servings_platform_admin_all"
  on public.food_servings for all
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

drop policy if exists "exercises_platform_admin_all" on public.exercises;
create policy "exercises_platform_admin_all"
  on public.exercises for all
  using (owner_id is null and public.is_platform_admin())
  with check (owner_id is null and public.is_platform_admin());
