-- =====================================================================
-- FitSync — Migration 0015: Critical RLS Security Hardening
-- =====================================================================
-- Run in Supabase SQL Editor after 0014_phase_2_1_external_connections.sql.
-- Fixes 3 critical authorization flaws found in the technical audit:
--   1. Blocks requester self-accepting their own pending buddy request.
--   2. Blocks unauthorized group joins & role='owner' self-escalation.
--   3. Blocks unauthorized joins to private group challenges.
-- Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Buddy Connections: ONLY receiver_id may accept a pending request
-- ---------------------------------------------------------------------
drop policy if exists "buddy_connections_update_participant" on public.buddy_connections;
drop policy if exists "buddy_connections_accept_receiver" on public.buddy_connections;
drop policy if exists "buddy_connections_block_participant" on public.buddy_connections;

create policy "buddy_connections_accept_receiver"
  on public.buddy_connections for update
  using (auth.uid() = receiver_id and status = 'pending')
  with check (auth.uid() = receiver_id and status in ('accepted', 'blocked'));

create policy "buddy_connections_block_participant"
  on public.buddy_connections for update
  using (auth.uid() = requester_id or auth.uid() = receiver_id)
  with check (
    (auth.uid() = requester_id or auth.uid() = receiver_id)
    and status = 'blocked'
  );

-- ---------------------------------------------------------------------
-- 2. Group Members: Only creator may direct-insert themselves as owner.
--    All other members MUST join via public.join_group_by_code().
-- ---------------------------------------------------------------------
drop policy if exists "group_members_insert_self" on public.group_members;
drop policy if exists "group_members_insert_creator_owner" on public.group_members;

create policy "group_members_insert_creator_owner"
  on public.group_members for insert
  with check (
    user_id = auth.uid()
    and role = 'owner'
    and exists (
      select 1 from public.groups g
      where g.id = group_members.group_id
        and g.created_by = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- 3. Challenge Participants: Caller must be allowed to view the challenge
-- ---------------------------------------------------------------------
drop policy if exists "challenge_participants_insert_self" on public.challenge_participants;
drop policy if exists "challenge_participants_insert_visible" on public.challenge_participants;

create policy "challenge_participants_insert_visible"
  on public.challenge_participants for insert
  with check (
    user_id = auth.uid()
    and public.can_view_challenge(challenge_id)
  );
