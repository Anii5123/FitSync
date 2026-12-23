-- =====================================================================
-- FitSync — Migration 0014: Phase 2.1 External Connections (Google Health)
-- =====================================================================
-- Run in Supabase SQL Editor after 0013_phase_2_6_notifications_reports.sql.
-- STRICT SECURITY:
--   - Stores AES-256-GCM encrypted OAuth tokens.
--   - RLS is enabled with NO direct select/insert/update policies for
--     `authenticated` so encrypted tokens can NEVER be read from client SDK.
--   - All reads/writes happen strictly server-side via service/secret key.
--   - Fully idempotent & safe to re-run.
-- =====================================================================

create table if not exists public.external_connections (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  provider          text not null check (provider in ('google_health')),
  access_token_enc  text,
  refresh_token_enc text,
  expires_at        timestamptz,
  scopes            text not null default '',
  status            text not null default 'connected' check (status in ('connected', 'disconnected', 'error')),
  last_synced_at    timestamptz,
  last_error        text not null default '',
  created_at        timestamptz not null default timezone('utc', now()),
  updated_at        timestamptz not null default timezone('utc', now()),
  unique (user_id, provider)
);

create index if not exists idx_external_connections_provider_status
  on public.external_connections (provider, status);

drop trigger if exists trg_external_connections_updated_at on public.external_connections;
create trigger trg_external_connections_updated_at
  before update on public.external_connections
  for each row execute function public.set_updated_at();

alter table public.external_connections enable row level security;

-- Deliberately revoke direct access from anon/authenticated roles.
revoke all on table public.external_connections from anon, authenticated;
