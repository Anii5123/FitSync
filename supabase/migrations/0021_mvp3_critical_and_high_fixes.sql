-- =====================================================================
-- FitSync — Migration 0021: Critical & High MVP 3 Audit Hardening
-- =====================================================================
-- Run in Supabase SQL Editor after 0020_phase_3_5_subscriptions.sql.
-- Fixes:
--   1. [CRITICAL] Column-level update guard on coach_clients so coaches/
--      admins can NEVER force-enable share_weight / share_meals, and
--      clients can NEVER mutate status / notes / ids.
--   2. [HIGH] accept_org_invite() blocks silent cross-org switching
--      while a user already belongs to another org.
--   3. [HIGH] remove_org_member() ends active coach_clients links and
--      resets consent flags inside the vacated org.
--   4. [HIGH] get_coach_client_metrics() evaluates each client's own
--      profiles.timezone instead of hardcoding 'Asia/Kolkata'.
-- Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Column-level consent & ownership guard on coach_clients
-- ---------------------------------------------------------------------
create or replace function public.enforce_coach_clients_update_guards()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_is_client boolean := (v_me = old.client_id);
  v_is_staff boolean := (
    (v_me = old.coach_id and public.current_user_org_id() = old.organization_id)
    or public.is_gym_admin_of(old.organization_id)
  );
begin
  -- Allow server/service_role contexts (auth.uid() is null) such as migrations/cleanup
  if v_me is null then
    return new;
  end if;

  if new.organization_id is distinct from old.organization_id
     or new.coach_id is distinct from old.coach_id
     or new.client_id is distinct from old.client_id then
    raise exception 'Cannot reassign organization_id, coach_id, or client_id.';
  end if;

  if (new.share_weight is distinct from old.share_weight
      or new.share_meals is distinct from old.share_meals)
     and not v_is_client then
    -- Staff may ONLY revoke consent when ending the assignment (never enable it!)
    if not (
      v_is_staff
      and new.status = 'ended'
      and new.share_weight = false
      and new.share_meals = false
    ) then
      raise exception 'Only the client may change their data-sharing consent flags.';
    end if;
  end if;

  if (new.status is distinct from old.status
      or new.notes is distinct from old.notes)
     and not v_is_staff then
    raise exception 'Only the assigned coach or gym admin may update assignment status or notes.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_coach_clients_update_guards on public.coach_clients;
create trigger trg_coach_clients_update_guards
  before update on public.coach_clients
  for each row execute function public.enforce_coach_clients_update_guards();

-- ---------------------------------------------------------------------
-- 2. Block silent cross-org switching in accept_org_invite()
-- ---------------------------------------------------------------------
create or replace function public.accept_org_invite(code_text text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_inv record;
  v_org_name text;
  v_cur_role public.user_role;
  v_cur_org uuid;
  v_next_role public.user_role;
begin
  if v_me is null then
    return jsonb_build_object('ok', false, 'error', 'Please sign in first.');
  end if;

  select * into v_inv
  from public.org_invites
  where upper(code) = upper(trim(coalesce(code_text, '')))
  for update;

  if v_inv.id is null or not v_inv.is_active then
    return jsonb_build_object('ok', false, 'error', 'Invalid or inactive invite code.');
  end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then
    return jsonb_build_object('ok', false, 'error', 'This invite link has expired.');
  end if;
  if v_inv.uses_count >= v_inv.max_uses then
    return jsonb_build_object('ok', false, 'error', 'This invite link has reached its limit.');
  end if;

  select name into v_org_name
  from public.organizations
  where id = v_inv.organization_id and status = 'active';
  if v_org_name is null then
    return jsonb_build_object('ok', false, 'error', 'Organization is no longer active.');
  end if;

  select role, organization_id into v_cur_role, v_cur_org
  from public.profiles where id = v_me;

  if v_cur_org = v_inv.organization_id then
    return jsonb_build_object('ok', true, 'org_name', v_org_name, 'already_member', true);
  end if;

  if v_cur_org is not null and v_cur_role <> 'PLATFORM_ADMIN' then
    return jsonb_build_object(
      'ok', false,
      'error', 'Leave your current organization on /org before joining a different gym.'
    );
  end if;

  if v_cur_role = 'PLATFORM_ADMIN' then
    v_next_role := 'PLATFORM_ADMIN';
  else
    v_next_role := v_inv.invited_role;
  end if;

  update public.profiles
    set organization_id = v_inv.organization_id,
        role = v_next_role
    where id = v_me;

  update public.org_invites
    set uses_count = uses_count + 1
    where id = v_inv.id;

  return jsonb_build_object('ok', true, 'org_name', v_org_name, 'role', v_next_role);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. End stale coach_clients & reset consent flags in remove_org_member()
-- ---------------------------------------------------------------------
create or replace function public.remove_org_member(target_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_my_org uuid := public.current_user_org_id();
  v_my_role public.user_role := public.current_user_role();
  v_target_org uuid;
  v_target_role public.user_role;
begin
  select organization_id, role into v_target_org, v_target_role
  from public.profiles where id = target_user_id;

  -- Self-leave is always allowed
  if target_user_id = v_me then
    if v_target_org is not null then
      update public.coach_clients
        set status = 'ended',
            share_weight = false,
            share_meals = false
        where organization_id = v_target_org
          and (coach_id = v_me or client_id = v_me);
    end if;

    update public.profiles
      set organization_id = null,
          role = case when v_target_role = 'PLATFORM_ADMIN' then 'PLATFORM_ADMIN'::public.user_role else 'USER'::public.user_role end
      where id = v_me;
    return jsonb_build_object('ok', true, 'left', true);
  end if;

  if v_my_role not in ('GYM_ADMIN', 'PLATFORM_ADMIN') then
    return jsonb_build_object('ok', false, 'error', 'Only Gym Admins can remove members.');
  end if;
  if v_target_org is null or (v_my_role <> 'PLATFORM_ADMIN' and v_target_org <> v_my_org) then
    return jsonb_build_object('ok', false, 'error', 'Member not found in your organization.');
  end if;
  if v_target_role = 'PLATFORM_ADMIN' then
    return jsonb_build_object('ok', false, 'error', 'Cannot remove a platform administrator.');
  end if;

  update public.coach_clients
    set status = 'ended',
        share_weight = false,
        share_meals = false
    where organization_id = v_target_org
      and (coach_id = target_user_id or client_id = target_user_id);

  update public.profiles
    set organization_id = null,
        role = 'USER'
    where id = target_user_id;

  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Per-client timezone inside get_coach_client_metrics()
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
        and ds.local_date >= (ct.today - 6)
    ), 0) as avg_completion_7d,
    coalesce((
      select count(*)::integer
      from public.workout_sessions ws
      where ws.user_id = cc.client_id
        and ws.completed_at is not null
        and ws.local_date >= (ct.today - 6)
    ), 0) as workouts_7d,
    coalesce((
      select fp.workouts_per_week from public.fitness_profiles fp where fp.user_id = cc.client_id
    ), 4) as workouts_target,
    coalesce((
      select round(avg(al.steps))::integer
      from public.activity_logs al
      where al.user_id = cc.client_id
        and al.local_date >= (ct.today - 6)
    ), 0) as avg_steps_7d,
    greatest(0, 7 - coalesce((
      select count(*)::integer
      from public.daily_summaries ds
      where ds.user_id = cc.client_id
        and ds.local_date >= (ct.today - 6)
        and ds.completion_pct >= 45
    ), 0)) as streak_breaks_7d,
    coalesce((
      select count(*)::integer
      from public.workout_sessions ws
      where ws.user_id = cc.client_id
        and ws.completed_at is not null
        and ws.local_date >= (ct.today - 6)
    ), 0) < greatest(1, coalesce((
      select fp.workouts_per_week from public.fitness_profiles fp where fp.user_id = cc.client_id
    ), 4) - 1) as missed_workouts,
    coalesce((
      with recent_w as (
        select wl.weight_kg
        from public.weight_logs wl
        where wl.user_id = cc.client_id
          and wl.local_date >= (ct.today - 14)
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
        and ds.local_date >= (ct.today - 6)
    ) else null end as avg_calories_7d
  from public.coach_clients cc
  join public.profiles p on p.id = cc.client_id
  cross join lateral (
    select (timezone(coalesce(nullif(p.timezone, ''), 'Asia/Kolkata'), now()))::date as today
  ) ct
  where cc.organization_id = v_org
    and (
      cc.coach_id = v_me
      or v_role in ('GYM_ADMIN', 'PLATFORM_ADMIN')
    )
    and cc.status = 'active'
  order by avg_completion_7d asc, full_name asc;
end;
$$;
