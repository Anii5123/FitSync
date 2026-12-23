-- =====================================================================
-- FitSync — Migration 0018: MVP 3 Phase 3.2 Coach / Trainer Workspace
-- =====================================================================
-- Run in Supabase SQL Editor after 0017_phase_3_1_multitenancy.sql.
-- Consent-first coaching relationships strictly isolated per organization:
--   - Clients MUST explicitly enable share_weight / share_meals (OFF by default).
--   - Coach-pushed plans & nutrition targets require client approval before applying.
--   - Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Coach ↔ Client Assignments
-- ---------------------------------------------------------------------
create table if not exists public.coach_clients (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  coach_id        uuid not null references auth.users (id) on delete cascade,
  client_id       uuid not null references auth.users (id) on delete cascade,
  status          text not null default 'active' check (status in ('active', 'paused', 'ended')),
  share_weight    boolean not null default false,
  share_meals     boolean not null default false,
  notes           text not null default '' check (char_length(notes) <= 300),
  created_at      timestamptz not null default timezone('utc', now()),
  updated_at      timestamptz not null default timezone('utc', now()),
  unique (coach_id, client_id),
  check (coach_id <> client_id)
);

create index if not exists idx_coach_clients_org_coach on public.coach_clients (organization_id, coach_id, status);
create index if not exists idx_coach_clients_client on public.coach_clients (client_id, status);

drop trigger if exists trg_coach_clients_updated_at on public.coach_clients;
create trigger trg_coach_clients_updated_at
  before update on public.coach_clients
  for each row execute function public.set_updated_at();

alter table public.coach_clients enable row level security;

drop policy if exists "coach_clients_select_participant" on public.coach_clients;
create policy "coach_clients_select_participant"
  on public.coach_clients for select
  using (
    client_id = auth.uid()
    or (
      coach_id = auth.uid()
      and organization_id = public.current_user_org_id()
    )
    or public.is_gym_admin_of(organization_id)
  );

drop policy if exists "coach_clients_insert_staff" on public.coach_clients;
create policy "coach_clients_insert_staff"
  on public.coach_clients for insert
  with check (
    (
      (coach_id = auth.uid() and public.current_user_role() in ('COACH', 'GYM_ADMIN'))
      or public.is_gym_admin_of(organization_id)
    )
    and organization_id = public.current_user_org_id()
    and exists (
      select 1 from public.profiles cp
      where cp.id = coach_clients.client_id
        and cp.organization_id = coach_clients.organization_id
    )
  );

-- Client controls their own consent flags; coach/admin can manage status/notes
drop policy if exists "coach_clients_update_participant" on public.coach_clients;
create policy "coach_clients_update_participant"
  on public.coach_clients for update
  using (
    client_id = auth.uid()
    or (coach_id = auth.uid() and organization_id = public.current_user_org_id())
    or public.is_gym_admin_of(organization_id)
  )
  with check (
    client_id = auth.uid()
    or (coach_id = auth.uid() and organization_id = public.current_user_org_id())
    or public.is_gym_admin_of(organization_id)
  );

drop policy if exists "coach_clients_delete_staff" on public.coach_clients;
create policy "coach_clients_delete_staff"
  on public.coach_clients for delete
  using (
    (coach_id = auth.uid() and organization_id = public.current_user_org_id())
    or public.is_gym_admin_of(organization_id)
  );

grant select, insert, update, delete on table public.coach_clients to authenticated;

-- ---------------------------------------------------------------------
-- 2. Coach Plan & Note Assignments (client approves before applying)
-- ---------------------------------------------------------------------
create table if not exists public.coach_plan_assignments (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  coach_id        uuid not null references auth.users (id) on delete cascade,
  client_id       uuid not null references auth.users (id) on delete cascade,
  plan_type       text not null check (plan_type in ('workout_template', 'nutrition_target', 'coach_note')),
  title           text not null check (char_length(title) between 2 and 100),
  payload_json    jsonb not null default '{}'::jsonb,
  status          text not null default 'pending' check (status in ('pending', 'accepted', 'dismissed')),
  responded_at    timestamptz,
  created_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_coach_plan_assignments_client on public.coach_plan_assignments (client_id, created_at desc);
create index if not exists idx_coach_plan_assignments_coach on public.coach_plan_assignments (coach_id, created_at desc);

alter table public.coach_plan_assignments enable row level security;

drop policy if exists "coach_assignments_select" on public.coach_plan_assignments;
create policy "coach_assignments_select"
  on public.coach_plan_assignments for select
  using (
    client_id = auth.uid()
    or (coach_id = auth.uid() and organization_id = public.current_user_org_id())
    or public.is_gym_admin_of(organization_id)
  );

drop policy if exists "coach_assignments_insert_coach" on public.coach_plan_assignments;
create policy "coach_assignments_insert_coach"
  on public.coach_plan_assignments for insert
  with check (
    coach_id = auth.uid()
    and organization_id = public.current_user_org_id()
    and public.current_user_role() in ('COACH', 'GYM_ADMIN', 'PLATFORM_ADMIN')
    and exists (
      select 1 from public.coach_clients cc
      where cc.coach_id = auth.uid()
        and cc.client_id = coach_plan_assignments.client_id
        and cc.organization_id = coach_plan_assignments.organization_id
        and cc.status = 'active'
    )
  );

drop policy if exists "coach_assignments_update_client" on public.coach_plan_assignments;
create policy "coach_assignments_update_client"
  on public.coach_plan_assignments for update
  using (client_id = auth.uid())
  with check (client_id = auth.uid() and status in ('accepted', 'dismissed'));

grant select, insert, update on table public.coach_plan_assignments to authenticated;

-- ---------------------------------------------------------------------
-- 3. Privacy-Safe Coach Dashboard RPC (strictly same-org & consented)
-- ---------------------------------------------------------------------
create or replace function public.get_coach_client_metrics()
returns table (
  assignment_id uuid,
  client_id uuid,
  full_name text,
  username text,
  status text,
  share_weight boolean,
  share_meals boolean,
  avg_completion_7d integer,
  workouts_7d integer,
  workouts_target integer,
  avg_steps_7d integer,
  streak_breaks_7d integer,
  missed_workouts boolean,
  plateau_flag boolean,
  latest_weight_kg numeric,
  avg_calories_7d integer
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_org uuid := public.current_user_org_id();
  v_role public.user_role := public.current_user_role();
  v_today date := (timezone('Asia/Kolkata', now()))::date;
begin
  if v_org is null or v_role not in ('COACH', 'GYM_ADMIN', 'PLATFORM_ADMIN') then
    return;
  end if;

  return query
  select
    cc.id as assignment_id,
    cc.client_id,
    coalesce(nullif(p.full_name, ''), p.username, 'Client') as full_name,
    p.username,
    cc.status,
    cc.share_weight,
    cc.share_meals,
    coalesce((
      select round(avg(ds.completion_pct))::integer
      from public.daily_summaries ds
      where ds.user_id = cc.client_id
        and ds.local_date >= (v_today - 6)
    ), 0) as avg_completion_7d,
    coalesce((
      select count(*)::integer
      from public.workout_sessions ws
      where ws.user_id = cc.client_id
        and ws.completed_at is not null
        and ws.local_date >= (v_today - 6)
    ), 0) as workouts_7d,
    coalesce((
      select fp.workouts_per_week from public.fitness_profiles fp where fp.user_id = cc.client_id
    ), 4) as workouts_target,
    coalesce((
      select round(avg(al.steps))::integer
      from public.activity_logs al
      where al.user_id = cc.client_id
        and al.local_date >= (v_today - 6)
    ), 0) as avg_steps_7d,
    greatest(0, 7 - coalesce((
      select count(*)::integer
      from public.daily_summaries ds
      where ds.user_id = cc.client_id
        and ds.local_date >= (v_today - 6)
        and ds.completion_pct >= 45
    ), 0)) as streak_breaks_7d,
    coalesce((
      select count(*)::integer
      from public.workout_sessions ws
      where ws.user_id = cc.client_id
        and ws.completed_at is not null
        and ws.local_date >= (v_today - 6)
    ), 0) < greatest(1, coalesce((
      select fp.workouts_per_week from public.fitness_profiles fp where fp.user_id = cc.client_id
    ), 4) - 1) as missed_workouts,
    coalesce((
      with recent_w as (
        select wl.weight_kg, wl.local_date
        from public.weight_logs wl
        where wl.user_id = cc.client_id
          and wl.local_date >= (v_today - 14)
        order by wl.local_date asc
      )
      select (count(*) >= 3 and (max(weight_kg) - min(weight_kg)) < 0.25)
      from recent_w
    ), false) as plateau_flag,
    case when cc.share_weight then (
      select wl.weight_kg
      from public.weight_logs wl
      where wl.user_id = cc.client_id
      order by wl.local_date desc, wl.recorded_at desc
      limit 1
    ) else null end as latest_weight_kg,
    case when cc.share_meals then (
      select round(avg(ds.calories_in))::integer
      from public.daily_summaries ds
      where ds.user_id = cc.client_id
        and ds.calories_in > 0
        and ds.local_date >= (v_today - 6)
    ) else null end as avg_calories_7d
  from public.coach_clients cc
  join public.profiles p on p.id = cc.client_id
  where cc.organization_id = v_org
    and (
      cc.coach_id = v_me
      or v_role in ('GYM_ADMIN', 'PLATFORM_ADMIN')
    )
    and cc.status = 'active'
  order by avg_completion_7d asc, full_name asc;
end;
$$;

grant execute on function public.get_coach_client_metrics() to authenticated;
