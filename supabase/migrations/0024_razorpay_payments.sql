-- =====================================================================
-- FitSync — Migration 0024: Razorpay Gym Billing Payment Ledger
-- =====================================================================
-- Run in Supabase SQL Editor after 0023_multi_goals.sql.
-- Stores idempotent Razorpay orders & verified payments for gym plans.
-- STRICT SECURITY:
--   - Org admins can READ their own organization's payment history.
--   - All INSERT/UPDATE/DELETE happen strictly server-side (service_role)
--     after HMAC-SHA256 signature verification.
-- Fully idempotent & safe to re-run.
-- =====================================================================

create table if not exists public.payment_orders (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null references public.organizations (id) on delete cascade,
  user_id             uuid references auth.users (id) on delete set null,
  plan_tier           text not null check (plan_tier in ('starter', 'pro')),
  amount_paise        integer not null check (amount_paise > 0),
  currency            text not null default 'INR',
  razorpay_order_id   text not null unique,
  razorpay_payment_id text unique,
  status              text not null default 'created' check (status in ('created', 'paid', 'failed')),
  paid_at             timestamptz,
  created_at          timestamptz not null default timezone('utc', now()),
  updated_at          timestamptz not null default timezone('utc', now())
);

create index if not exists idx_payment_orders_org_created
  on public.payment_orders (organization_id, created_at desc);

drop trigger if exists trg_payment_orders_updated_at on public.payment_orders;
create trigger trg_payment_orders_updated_at
  before update on public.payment_orders
  for each row execute function public.set_updated_at();

alter table public.payment_orders enable row level security;

drop policy if exists "payment_orders_select_admin" on public.payment_orders;
create policy "payment_orders_select_admin"
  on public.payment_orders for select
  using (
    public.is_gym_admin_of(organization_id)
    or public.is_platform_admin()
  );

grant select on table public.payment_orders to authenticated;
revoke insert, update, delete on table public.payment_orders from anon, authenticated;
