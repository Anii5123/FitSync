-- =====================================================================
-- FitSync — Migration 0012: Phase 2.5 Gemini AI Quota & Usage Logs
-- =====================================================================
-- Run in Supabase SQL Editor after 0011_phase_2_4_progress_photos.sql.
-- Protects Gemini API quota per user per local day.
-- Explicit GRANTs + RLS included. Fully idempotent.
-- =====================================================================

create table if not exists public.ai_usage_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  local_date  date not null,
  endpoint    text not null check (endpoint in ('parse_meal', 'swap_food', 'explain_rec')),
  tokens_used integer not null default 0 check (tokens_used >= 0),
  success     boolean not null default true,
  created_at  timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ai_usage_logs_user_date
  on public.ai_usage_logs (user_id, local_date desc);

alter table public.ai_usage_logs enable row level security;

drop policy if exists "ai_usage_logs_select_own" on public.ai_usage_logs;
create policy "ai_usage_logs_select_own"
  on public.ai_usage_logs for select
  using (auth.uid() = user_id);

drop policy if exists "ai_usage_logs_insert_own" on public.ai_usage_logs;
create policy "ai_usage_logs_insert_own"
  on public.ai_usage_logs for insert
  with check (auth.uid() = user_id);

grant select, insert on table public.ai_usage_logs to authenticated;
