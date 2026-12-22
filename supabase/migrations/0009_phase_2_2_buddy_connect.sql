-- =====================================================================
-- FitSync — Migration 0009: Phase 2.2 Buddy Connect & Privacy Engine
-- =====================================================================
-- Run in Supabase SQL Editor after 0008_day_mode.sql.
-- Enterprise Privacy Rules:
--   - Weight, waist, calories, and photos default to STRICTLY PRIVATE (false).
--   - Server-side Postgres RPC functions enforce sharing settings on EVERY
--     read (never trust frontend hiding alone!).
--   - Explicit GRANTs included for `authenticated` role alongside RLS.
--   - Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Buddy Connections
-- ---------------------------------------------------------------------
create table if not exists public.buddy_connections (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  receiver_id  uuid not null references auth.users (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'blocked')),
  created_at   timestamptz not null default timezone('utc', now()),
  updated_at   timestamptz not null default timezone('utc', now()),
  check (requester_id <> receiver_id)
);

-- Prevent duplicate connections regardless of direction (A->B == B->A)
create unique index if not exists idx_buddy_connections_pair
  on public.buddy_connections (least(requester_id, receiver_id), greatest(requester_id, receiver_id));

create index if not exists idx_buddy_connections_requester on public.buddy_connections (requester_id, status);
create index if not exists idx_buddy_connections_receiver on public.buddy_connections (receiver_id, status);

drop trigger if exists trg_buddy_connections_updated_at on public.buddy_connections;
create trigger trg_buddy_connections_updated_at
  before update on public.buddy_connections
  for each row execute function public.set_updated_at();

alter table public.buddy_connections enable row level security;

drop policy if exists "buddy_connections_select_participant" on public.buddy_connections;
create policy "buddy_connections_select_participant"
  on public.buddy_connections for select
  using (auth.uid() = requester_id or auth.uid() = receiver_id);

drop policy if exists "buddy_connections_insert_requester" on public.buddy_connections;
create policy "buddy_connections_insert_requester"
  on public.buddy_connections for insert
  with check (auth.uid() = requester_id and status = 'pending');

drop policy if exists "buddy_connections_update_participant" on public.buddy_connections;
create policy "buddy_connections_update_participant"
  on public.buddy_connections for update
  using (auth.uid() = requester_id or auth.uid() = receiver_id)
  with check (auth.uid() = requester_id or auth.uid() = receiver_id);

drop policy if exists "buddy_connections_delete_participant" on public.buddy_connections;
create policy "buddy_connections_delete_participant"
  on public.buddy_connections for delete
  using (auth.uid() = requester_id or auth.uid() = receiver_id);

-- ---------------------------------------------------------------------
-- 2. Granular Per-Buddy Sharing Settings (Sensitive fields default FALSE)
-- ---------------------------------------------------------------------
create table if not exists public.buddy_sharing_settings (
  user_id    uuid not null references auth.users (id) on delete cascade,
  buddy_id   uuid not null references auth.users (id) on delete cascade,
  data_type  text not null check (
    data_type in (
      'steps', 'workout_streak', 'workouts_done', 'challenges',
      'weight', 'waist', 'calories', 'photos'
    )
  ),
  is_enabled boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, buddy_id, data_type),
  check (user_id <> buddy_id)
);

drop trigger if exists trg_buddy_sharing_updated_at on public.buddy_sharing_settings;
create trigger trg_buddy_sharing_updated_at
  before update on public.buddy_sharing_settings
  for each row execute function public.set_updated_at();

alter table public.buddy_sharing_settings enable row level security;

-- Only the data owner can read or edit their outgoing sharing permissions
drop policy if exists "buddy_sharing_all_owner" on public.buddy_sharing_settings;
create policy "buddy_sharing_all_owner"
  on public.buddy_sharing_settings for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 3. Activity Feed & Reactions (never stores weight/waist/calories!)
-- ---------------------------------------------------------------------
create table if not exists public.activity_feed (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  activity_type text not null check (
    activity_type in ('workout_completed', 'steps_milestone', 'streak_milestone', 'buddy_joined', 'custom_win')
  ),
  summary       text not null check (char_length(summary) <= 200),
  local_date    date not null,
  created_at    timestamptz not null default timezone('utc', now())
);

create index if not exists idx_activity_feed_user_created on public.activity_feed (user_id, created_at desc);

alter table public.activity_feed enable row level security;

drop policy if exists "activity_feed_select_friends" on public.activity_feed;
create policy "activity_feed_select_friends"
  on public.activity_feed for select
  using (
    auth.uid() = user_id
    or exists (
      select 1 from public.buddy_connections bc
      where bc.status = 'accepted'
        and (
          (bc.requester_id = auth.uid() and bc.receiver_id = activity_feed.user_id)
          or (bc.receiver_id = auth.uid() and bc.requester_id = activity_feed.user_id)
        )
    )
  );

drop policy if exists "activity_feed_insert_own" on public.activity_feed;
create policy "activity_feed_insert_own"
  on public.activity_feed for insert
  with check (auth.uid() = user_id);

drop policy if exists "activity_feed_delete_own" on public.activity_feed;
create policy "activity_feed_delete_own"
  on public.activity_feed for delete
  using (auth.uid() = user_id);

create table if not exists public.reactions (
  id            uuid primary key default gen_random_uuid(),
  activity_id   uuid not null references public.activity_feed (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  reaction_type text not null check (reaction_type in ('cheer', 'fire', 'clap', 'strong')),
  created_at    timestamptz not null default timezone('utc', now()),
  unique (activity_id, user_id, reaction_type)
);

alter table public.reactions enable row level security;

drop policy if exists "reactions_select_visible" on public.reactions;
create policy "reactions_select_visible"
  on public.reactions for select
  using (
    exists (
      select 1 from public.activity_feed af
      where af.id = reactions.activity_id
    )
  );

drop policy if exists "reactions_insert_own" on public.reactions;
create policy "reactions_insert_own"
  on public.reactions for insert
  with check (auth.uid() = user_id);

drop policy if exists "reactions_delete_own" on public.reactions;
create policy "reactions_delete_own"
  on public.reactions for delete
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 4. Explicit Table Grants for `authenticated`
-- ---------------------------------------------------------------------
grant select, insert, update, delete on table public.buddy_connections to authenticated;
grant select, insert, update, delete on table public.buddy_sharing_settings to authenticated;
grant select, insert, delete on table public.activity_feed to authenticated;
grant select, insert, delete on table public.reactions to authenticated;

-- ---------------------------------------------------------------------
-- 5. Privacy-Safe Server-Side RPC Functions
-- ---------------------------------------------------------------------

-- Search users by username or name (NEVER exposes email, dob, or health data)
create or replace function public.search_buddies(query_text text)
returns table (
  id uuid,
  username text,
  full_name text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.full_name
  from public.profiles p
  where p.id <> auth.uid()
    and p.username is not null
    and (
      p.username ilike '%' || trim(coalesce(query_text, '')) || '%'
      or p.full_name ilike '%' || trim(coalesce(query_text, '')) || '%'
    )
    and not exists (
      select 1 from public.buddy_connections bc
      where bc.status = 'blocked'
        and (
          (bc.requester_id = auth.uid() and bc.receiver_id = p.id)
          or (bc.receiver_id = auth.uid() and bc.requester_id = p.id)
        )
    )
  order by p.username asc
  limit 15;
$$;

-- Fetch a buddy's shared progress strictly respecting THEIR sharing flags!
create or replace function public.get_buddy_shared_progress(target_buddy_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_connected boolean := false;
  v_tz text := 'Asia/Kolkata';
  v_today date;
  v_profile jsonb;
  v_share_steps boolean := false;
  v_share_workouts boolean := false;
  v_share_streak boolean := false;
  v_share_weight boolean := false;
  v_share_waist boolean := false;
  v_share_calories boolean := false;
  v_steps integer := null;
  v_steps_target integer := null;
  v_workouts_week integer := null;
  v_streak_days integer := null;
  v_weight_kg numeric := null;
  v_waist_cm numeric := null;
  v_calories_today numeric := null;
begin
  -- Verify accepted connection
  select exists (
    select 1 from public.buddy_connections bc
    where bc.status = 'accepted'
      and (
        (bc.requester_id = v_me and bc.receiver_id = target_buddy_id)
        or (bc.receiver_id = v_me and bc.requester_id = target_buddy_id)
      )
  ) into v_connected;

  if not v_connected then
    return null;
  end if;

  select
    jsonb_build_object('id', p.id, 'username', p.username, 'full_name', p.full_name),
    coalesce(p.timezone, 'Asia/Kolkata')
  into v_profile, v_tz
  from public.profiles p
  where p.id = target_buddy_id;

  v_today := (timezone(v_tz, now()))::date;

  -- Check outgoing flags granted BY target_buddy_id TO caller (v_me)
  select coalesce(bool_or(is_enabled), false) into v_share_steps
    from public.buddy_sharing_settings where user_id = target_buddy_id and buddy_id = v_me and data_type = 'steps';
  select coalesce(bool_or(is_enabled), false) into v_share_workouts
    from public.buddy_sharing_settings where user_id = target_buddy_id and buddy_id = v_me and data_type = 'workouts_done';
  select coalesce(bool_or(is_enabled), false) into v_share_streak
    from public.buddy_sharing_settings where user_id = target_buddy_id and buddy_id = v_me and data_type = 'workout_streak';
  select coalesce(bool_or(is_enabled), false) into v_share_weight
    from public.buddy_sharing_settings where user_id = target_buddy_id and buddy_id = v_me and data_type = 'weight';
  select coalesce(bool_or(is_enabled), false) into v_share_waist
    from public.buddy_sharing_settings where user_id = target_buddy_id and buddy_id = v_me and data_type = 'waist';
  select coalesce(bool_or(is_enabled), false) into v_share_calories
    from public.buddy_sharing_settings where user_id = target_buddy_id and buddy_id = v_me and data_type = 'calories';

  if v_share_steps then
    select coalesce(al.steps, 0) into v_steps
      from public.activity_logs al
      where al.user_id = target_buddy_id and al.local_date = v_today;
    select coalesce(fp.daily_steps_target, 8000) into v_steps_target
      from public.fitness_profiles fp where fp.user_id = target_buddy_id;
    v_steps := coalesce(v_steps, 0);
  end if;

  if v_share_workouts then
    select count(*)::integer into v_workouts_week
      from public.workout_sessions ws
      where ws.user_id = target_buddy_id
        and ws.completed_at is not null
        and ws.local_date >= (v_today - 6);
  end if;

  if v_share_streak then
    select count(*)::integer into v_streak_days
      from public.daily_summaries ds
      where ds.user_id = target_buddy_id
        and ds.local_date >= (v_today - 13)
        and ds.completion_pct >= 45;
  end if;

  if v_share_weight then
    select wl.weight_kg into v_weight_kg
      from public.weight_logs wl
      where wl.user_id = target_buddy_id
      order by wl.local_date desc, wl.recorded_at desc
      limit 1;
  end if;

  if v_share_waist then
    select bm.value_cm into v_waist_cm
      from public.body_measurements bm
      where bm.user_id = target_buddy_id and bm.measurement_type = 'waist'
      order by bm.local_date desc, bm.measured_at desc
      limit 1;
  end if;

  if v_share_calories then
    select coalesce(sum(mli.calories), 0) into v_calories_today
      from public.meal_logs ml
      join public.meal_log_items mli on mli.meal_log_id = ml.id
      where ml.user_id = target_buddy_id and ml.local_date = v_today;
  end if;

  return jsonb_build_object(
    'profile', v_profile,
    'local_date', v_today,
    'shared', jsonb_build_object(
      'steps', v_share_steps,
      'workouts_done', v_share_workouts,
      'workout_streak', v_share_streak,
      'weight', v_share_weight,
      'waist', v_share_waist,
      'calories', v_share_calories
    ),
    'metrics', jsonb_build_object(
      'steps', v_steps,
      'steps_target', v_steps_target,
      'workouts_last_7d', v_workouts_week,
      'active_days_14d', v_streak_days,
      'weight_kg', v_weight_kg,
      'waist_cm', v_waist_cm,
      'calories_today', v_calories_today
    )
  );
end;
$$;

-- Helper: list profile metadata strictly for connected/pending buddies
create or replace function public.get_my_buddy_profiles()
returns table (
  connection_id uuid,
  buddy_id uuid,
  username text,
  full_name text,
  status text,
  direction text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    bc.id as connection_id,
    case when bc.requester_id = auth.uid() then bc.receiver_id else bc.requester_id end as buddy_id,
    p.username,
    p.full_name,
    bc.status,
    case when bc.requester_id = auth.uid() then 'sent' else 'received' end as direction,
    bc.created_at
  from public.buddy_connections bc
  join public.profiles p
    on p.id = case when bc.requester_id = auth.uid() then bc.receiver_id else bc.requester_id end
  where bc.requester_id = auth.uid() or bc.receiver_id = auth.uid()
  order by bc.created_at desc;
$$;

grant execute on function public.search_buddies(text) to authenticated;
grant execute on function public.get_buddy_shared_progress(uuid) to authenticated;
grant execute on function public.get_my_buddy_profiles() to authenticated;

-- Auto-seed safe default sharing flags for BOTH users when a request is accepted
-- (accountability stats ON; weight/waist/calories/photos STRICTLY OFF by default)
create or replace function public.seed_buddy_sharing_on_accept()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_defaults jsonb := '[
    ["steps", true],
    ["workouts_done", true],
    ["workout_streak", true],
    ["challenges", true],
    ["weight", false],
    ["waist", false],
    ["calories", false],
    ["photos", false]
  ]'::jsonb;
  v_pair jsonb;
begin
  if new.status = 'accepted' and (tg_op = 'INSERT' or old.status <> 'accepted') then
    for v_pair in select * from jsonb_array_elements(v_defaults) loop
      insert into public.buddy_sharing_settings (user_id, buddy_id, data_type, is_enabled)
      values (new.requester_id, new.receiver_id, v_pair ->> 0, (v_pair ->> 1)::boolean)
      on conflict (user_id, buddy_id, data_type) do nothing;

      insert into public.buddy_sharing_settings (user_id, buddy_id, data_type, is_enabled)
      values (new.receiver_id, new.requester_id, v_pair ->> 0, (v_pair ->> 1)::boolean)
      on conflict (user_id, buddy_id, data_type) do nothing;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_buddy_connections_seed_sharing on public.buddy_connections;
create trigger trg_buddy_connections_seed_sharing
  after insert or update of status on public.buddy_connections
  for each row execute function public.seed_buddy_sharing_on_accept();
