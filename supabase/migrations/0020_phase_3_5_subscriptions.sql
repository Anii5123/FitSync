-- =====================================================================
-- FitSync — Migration 0020: MVP 3 Phase 3.5 Subscriptions Schema
-- =====================================================================
-- Run in Supabase SQL Editor after 0019_phase_3_3_branding_admin.sql.
-- Ready for Razorpay / Stripe seat-based gym billing webhooks.
-- STRICT SECURITY:
--   - Org admins can READ their own subscription status & seat limit.
--   - ONLY PLATFORM_ADMIN or server-side webhooks (service_role) may write.
-- Fully idempotent & safe to re-run.
-- =====================================================================

create table if not exists public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  organization_id          uuid not null unique references public.organizations (id) on delete cascade,
  plan_tier                text not null default 'free'
    check (plan_tier in ('free', 'starter', 'pro', 'enterprise')),
  seat_limit               integer not null default 5 check (seat_limit between 1 and 10000),
  status                   text not null default 'trialing'
    check (status in ('trialing', 'active', 'past_due', 'canceled')),
  provider                 text not null default 'manual'
    check (provider in ('manual', 'razorpay', 'stripe')),
  provider_customer_id     text,
  provider_subscription_id text,
  current_period_end       timestamptz,
  created_at               timestamptz not null default timezone('utc', now()),
  updated_at               timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

alter table public.subscriptions enable row level security;

drop policy if exists "subscriptions_select_admin" on public.subscriptions;
create policy "subscriptions_select_admin"
  on public.subscriptions for select
  using (
    public.is_gym_admin_of(organization_id)
    or public.is_platform_admin()
  );

drop policy if exists "subscriptions_write_platform_admin" on public.subscriptions;
create policy "subscriptions_write_platform_admin"
  on public.subscriptions for all
  using (public.is_platform_admin())
  with check (public.is_platform_admin());

grant select on table public.subscriptions to authenticated;
grant insert, update, delete on table public.subscriptions to authenticated;
