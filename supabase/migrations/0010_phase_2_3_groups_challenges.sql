-- =====================================================================
-- FitSync — Migration 0010: Phase 2.3 Groups, Challenges & Leaderboards
-- =====================================================================
-- Run in Supabase SQL Editor after 0009_phase_2_2_buddy_connect.sql.
-- Safety & Privacy Rules:
--   - Challenges reward consistency & healthy movement (never extreme weight loss).
--   - Leaderboards expose ONLY challenge metric progress (no weight/waist/calories).
--   - Recursion-safe membership helper + explicit GRANTs for `authenticated`.
--   - Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Private Groups & Members
-- ---------------------------------------------------------------------
create table if not exists public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 60),
  description text not null default '' check (char_length(description) <= 240),
  invite_code text not null unique,
  created_by  uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default timezone('utc', now())
);

create table if not exists public.group_members (
  group_id  uuid not null references public.groups (id) on delete cascade,
  user_id   uuid not null references auth.users (id) on delete cascade,
  role      text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default timezone('utc', now()),
  primary key (group_id, user_id)
);

create index if not exists idx_group_members_user_id on public.group_members (user_id);

-- Recursion-safe membership check helper
create or replace function public.is_group_member(target_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members gm
    where gm.group_id = target_group_id
      and gm.user_id = auth.uid()
  );
$$;

grant execute on function public.is_group_member(uuid) to authenticated;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

drop policy if exists "groups_select_member" on public.groups;
create policy "groups_select_member"
  on public.groups for select
  using (created_by = auth.uid() or public.is_group_member(id));

drop policy if exists "groups_insert_own" on public.groups;
create policy "groups_insert_own"
  on public.groups for insert
  with check (created_by = auth.uid());

drop policy if exists "groups_delete_owner" on public.groups;
create policy "groups_delete_owner"
  on public.groups for delete
  using (created_by = auth.uid());

drop policy if exists "group_members_select_same_group" on public.group_members;
create policy "group_members_select_same_group"
  on public.group_members for select
  using (user_id = auth.uid() or public.is_group_member(group_id));

drop policy if exists "group_members_insert_self" on public.group_members;
create policy "group_members_insert_self"
  on public.group_members for insert
  with check (user_id = auth.uid());

drop policy if exists "group_members_delete_self_or_owner" on public.group_members;
create policy "group_members_delete_self_or_owner"
  on public.group_members for delete
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.groups g
      where g.id = group_members.group_id and g.created_by = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- 2. Challenges & Participants
-- ---------------------------------------------------------------------
create table if not exists public.challenges (
  id             uuid primary key default gen_random_uuid(),
  group_id       uuid references public.groups (id) on delete cascade,
  title          text not null check (char_length(title) between 3 and 80),
  description    text not null default '' check (char_length(description) <= 240),
  challenge_type text not null check (challenge_type in ('steps_7d', 'workouts_30d', 'consistency_7d', 'custom_steps')),
  target_value   integer not null check (target_value > 0),
  unit           text not null check (unit in ('steps', 'workouts', 'days')),
  start_date     date not null,
  end_date       date not null,
  created_by     uuid not null references auth.users (id) on delete cascade,
  created_at     timestamptz not null default timezone('utc', now()),
  check (end_date >= start_date)
);

create index if not exists idx_challenges_dates on public.challenges (end_date desc, start_date desc);

create table if not exists public.challenge_participants (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  joined_at    timestamptz not null default timezone('utc', now()),
  primary key (challenge_id, user_id)
);

create index if not exists idx_challenge_participants_user on public.challenge_participants (user_id);

-- Helper: can caller view a challenge? (own, group member, or buddy of creator)
create or replace function public.can_view_challenge(target_challenge_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.challenges c
    where c.id = target_challenge_id
      and (
        c.created_by = auth.uid()
        or (c.group_id is not null and public.is_group_member(c.group_id))
        or exists (
          select 1 from public.challenge_participants cp
          where cp.challenge_id = c.id and cp.user_id = auth.uid()
        )
        or (
          c.group_id is null
          and exists (
            select 1 from public.buddy_connections bc
            where bc.status = 'accepted'
              and (
                (bc.requester_id = auth.uid() and bc.receiver_id = c.created_by)
                or (bc.receiver_id = auth.uid() and bc.requester_id = c.created_by)
              )
          )
        )
      )
  );
$$;

grant execute on function public.can_view_challenge(uuid) to authenticated;

alter table public.challenges enable row level security;
alter table public.challenge_participants enable row level security;

drop policy if exists "challenges_select_visible" on public.challenges;
create policy "challenges_select_visible"
  on public.challenges for select
  using (public.can_view_challenge(id));

drop policy if exists "challenges_insert_own" on public.challenges;
create policy "challenges_insert_own"
  on public.challenges for insert
  with check (created_by = auth.uid());

drop policy if exists "challenges_delete_owner" on public.challenges;
create policy "challenges_delete_owner"
  on public.challenges for delete
  using (created_by = auth.uid());

drop policy if exists "challenge_participants_select_visible" on public.challenge_participants;
create policy "challenge_participants_select_visible"
  on public.challenge_participants for select
  using (user_id = auth.uid() or public.can_view_challenge(challenge_id));

drop policy if exists "challenge_participants_insert_self" on public.challenge_participants;
create policy "challenge_participants_insert_self"
  on public.challenge_participants for insert
  with check (user_id = auth.uid());

drop policy if exists "challenge_participants_delete_self" on public.challenge_participants;
create policy "challenge_participants_delete_self"
  on public.challenge_participants for delete
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- 3. Explicit Grants
-- ---------------------------------------------------------------------
grant select, insert, delete on table public.groups to authenticated;
grant select, insert, delete on table public.group_members to authenticated;
grant select, insert, delete on table public.challenges to authenticated;
grant select, insert, delete on table public.challenge_participants to authenticated;

-- ---------------------------------------------------------------------
-- 4. RPCs: Join Group by Code & Live Privacy-Safe Leaderboard
-- ---------------------------------------------------------------------
create or replace function public.join_group_by_code(code_text text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_group record;
begin
  select id, name into v_group
  from public.groups
  where upper(invite_code) = upper(trim(coalesce(code_text, '')))
  limit 1;

  if v_group.id is null then
    return jsonb_build_object('ok', false, 'error', 'No private group found with that invite code.');
  end if;

  insert into public.group_members (group_id, user_id, role)
  values (v_group.id, auth.uid(), 'member')
  on conflict (group_id, user_id) do nothing;

  return jsonb_build_object('ok', true, 'group_id', v_group.id, 'group_name', v_group.name);
end;
$$;

create or replace function public.get_challenge_leaderboard(target_challenge_id uuid)
returns table (
  user_id uuid,
  full_name text,
  username text,
  progress_value integer,
  target_value integer,
  completed boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_ch record;
begin
  if not public.can_view_challenge(target_challenge_id) then
    return;
  end if;

  select c.challenge_type, c.target_value, c.unit, c.start_date, c.end_date
  into v_ch
  from public.challenges c
  where c.id = target_challenge_id;

  if v_ch.unit = 'steps' then
    return query
    select
      cp.user_id,
      coalesce(nullif(p.full_name, ''), p.username, 'Member') as full_name,
      p.username,
      coalesce((
        select sum(al.steps)::integer
        from public.activity_logs al
        where al.user_id = cp.user_id
          and al.local_date between v_ch.start_date and v_ch.end_date
      ), 0) as progress_value,
      v_ch.target_value,
      coalesce((
        select sum(al.steps)::integer
        from public.activity_logs al
        where al.user_id = cp.user_id
          and al.local_date between v_ch.start_date and v_ch.end_date
      ), 0) >= v_ch.target_value as completed
    from public.challenge_participants cp
    join public.profiles p on p.id = cp.user_id
    where cp.challenge_id = target_challenge_id
    order by progress_value desc, full_name asc;
  elsif v_ch.unit = 'workouts' then
    return query
    select
      cp.user_id,
      coalesce(nullif(p.full_name, ''), p.username, 'Member') as full_name,
      p.username,
      coalesce((
        select count(*)::integer
        from public.workout_sessions ws
        where ws.user_id = cp.user_id
          and ws.completed_at is not null
          and ws.local_date between v_ch.start_date and v_ch.end_date
      ), 0) as progress_value,
      v_ch.target_value,
      coalesce((
        select count(*)::integer
        from public.workout_sessions ws
        where ws.user_id = cp.user_id
          and ws.completed_at is not null
          and ws.local_date between v_ch.start_date and v_ch.end_date
      ), 0) >= v_ch.target_value as completed
    from public.challenge_participants cp
    join public.profiles p on p.id = cp.user_id
    where cp.challenge_id = target_challenge_id
    order by progress_value desc, full_name asc;
  else
    return query
    select
      cp.user_id,
      coalesce(nullif(p.full_name, ''), p.username, 'Member') as full_name,
      p.username,
      coalesce((
        select count(*)::integer
        from public.daily_summaries ds
        where ds.user_id = cp.user_id
          and ds.completion_pct >= 45
          and ds.local_date between v_ch.start_date and v_ch.end_date
      ), 0) as progress_value,
      v_ch.target_value,
      coalesce((
        select count(*)::integer
        from public.daily_summaries ds
        where ds.user_id = cp.user_id
          and ds.completion_pct >= 45
          and ds.local_date between v_ch.start_date and v_ch.end_date
      ), 0) >= v_ch.target_value as completed
    from public.challenge_participants cp
    join public.profiles p on p.id = cp.user_id
    where cp.challenge_id = target_challenge_id
    order by progress_value desc, full_name asc;
  end if;
end;
$$;

grant execute on function public.join_group_by_code(text) to authenticated;
grant execute on function public.get_challenge_leaderboard(uuid) to authenticated;
