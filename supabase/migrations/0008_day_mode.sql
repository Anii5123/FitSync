-- =====================================================================
-- FitSync — Migration 0008: 1-Tap "Today's Mode" (MVP 1 Polish)
-- =====================================================================
-- Run in Supabase SQL Editor. Fully idempotent & safe to re-run.
-- Supports varying daily work & travel schedules without tedious forms.
-- =====================================================================

alter table public.daily_summaries
  add column if not exists day_mode text not null default 'normal'
  check (day_mode in ('normal', 'travel', 'busy', 'wfh'));

-- Ensure authenticated role retains full access (RLS still isolates rows)
grant select, insert, update, delete on table public.daily_summaries to authenticated;
