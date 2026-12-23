-- =====================================================================
-- FitSync — Migration 0016: Medium/Low Audit Polish & AI Cache
-- =====================================================================
-- Run in Supabase SQL Editor after 0015_fix_critical_rls.sql.
--   1. Caches AI-explained coaching text on recommendations so reloads
--      don't lose explanations or waste Gemini quota.
--   2. Requires >= 2 chars in search_buddies() SQL RPC.
--   3. Verifies activity_feed visibility on reactions INSERT.
-- Fully idempotent & safe to re-run.
-- =====================================================================

-- 1. Cached AI explanation payload on recommendations
alter table public.recommendations
  add column if not exists ai_explanation_json jsonb;

-- 2. Minimum 2-char search guard in SQL (prevents empty-string enumeration)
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
  where char_length(trim(coalesce(query_text, ''))) >= 2
    and p.id <> auth.uid()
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

grant execute on function public.search_buddies(text) to authenticated;

-- 3. Require activity_feed visibility on reactions INSERT
drop policy if exists "reactions_insert_own" on public.reactions;
create policy "reactions_insert_own"
  on public.reactions for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.activity_feed af
      where af.id = reactions.activity_id
    )
  );
