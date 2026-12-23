-- =====================================================================
-- FitSync — Migration 0013: Phase 2.6 Notifications & Digest Logs
-- =====================================================================
-- Run in Supabase SQL Editor after 0012_phase_2_5_ai_usage_logs.sql.
-- Adds per-user notification opt-in/out preferences and an idempotent
-- audit log for weekly digest emails.
-- Explicit GRANTs + RLS included. Fully idempotent & safe to re-run.
-- =====================================================================

-- 1. Notification preferences on profiles (opt-in defaults)
alter table public.profiles
  add column if not exists notification_prefs_json jsonb not null
  default '{"weekly_digest_email":true,"buddy_invite_email":true,"challenge_updates":true}'::jsonb;

-- 2. Weekly digest email log (prevents duplicate sends on cron retries)
create table if not exists public.digest_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  week_start  date not null,
  week_end    date not null,
  status      text not null default 'sent' check (status in ('sent', 'failed', 'skipped')),
  error_text  text not null default '',
  sent_at     timestamptz not null default timezone('utc', now()),
  unique (user_id, week_start)
);

create index if not exists idx_digest_logs_user_sent
  on public.digest_logs (user_id, sent_at desc);

alter table public.digest_logs enable row level security;

drop policy if exists "digest_logs_select_own" on public.digest_logs;
create policy "digest_logs_select_own"
  on public.digest_logs for select
  using (auth.uid() = user_id);

-- Authenticated users can read their own delivery history; server cron inserts via secret key.
grant select on table public.digest_logs to authenticated;
