-- =====================================================================
-- FitSync — Migration 0023: Unlimited Multi-Goals CRUD Enhancements
-- =====================================================================
-- Run in Supabase SQL Editor after 0022_mvp3_medium_and_low_polish.sql.
-- Expands `fitness_goals` so users can create, update, track, complete,
-- and delete unlimited personal goals (steps, dumbbell weight, weekly
-- workouts, weight, waist, protein, sleep, or custom goals).
-- Fully idempotent & safe to re-run.
-- =====================================================================

alter table public.fitness_goals
  add column if not exists title text not null default '';

alter table public.fitness_goals
  add column if not exists start_value numeric(8,2);

alter table public.fitness_goals
  add column if not exists current_value numeric(8,2);

alter table public.fitness_goals
  add column if not exists notes text not null default '';

alter table public.fitness_goals
  drop constraint if exists fitness_goals_goal_type_check;

alter table public.fitness_goals
  add constraint fitness_goals_goal_type_check
  check (
    goal_type in (
      'fat_loss',
      'muscle_gain',
      'recomposition',
      'maintenance',
      'target_weight',
      'waist_target',
      'daily_steps',
      'weekly_workouts',
      'dumbbell_weight',
      'daily_protein',
      'daily_sleep',
      'custom'
    )
  );

-- Backfill friendly titles for older onboarding-created goals
update public.fitness_goals
set title = case goal_type
  when 'target_weight' then 'Target Weight'
  when 'waist_target' then 'Waist Target'
  when 'daily_steps' then 'Daily Steps'
  when 'weekly_workouts' then 'Weekly Workouts'
  when 'dumbbell_weight' then 'Increase Dumbbell Weight'
  when 'daily_protein' then 'Daily Protein'
  when 'daily_sleep' then 'Daily Sleep'
  else initcap(replace(goal_type, '_', ' '))
end
where title = '';

grant select, insert, update, delete on table public.fitness_goals to authenticated;
