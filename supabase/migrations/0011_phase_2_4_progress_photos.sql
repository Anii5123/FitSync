-- =====================================================================
-- FitSync — Migration 0011: Phase 2.4 Private Progress Photos
-- =====================================================================
-- Run in Supabase SQL Editor after 0010_phase_2_3_groups_challenges.sql.
-- Enterprise Privacy Rules:
--   - Bucket `progress-photos` is STRICTLY PRIVATE (public = false).
--   - Every object path is scoped to `{auth.uid()}/{filename}`.
--   - Short-TTL signed URLs are generated server-side only.
--   - Explicit GRANTs + RLS on both table and storage.objects.
--   - Fully idempotent & safe to re-run.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Progress Photos Metadata Table
-- ---------------------------------------------------------------------
create table if not exists public.progress_photos (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete set null,
  storage_path    text not null unique,
  pose_tag        text not null default 'front' check (pose_tag in ('front', 'side', 'back', 'other')),
  local_date      date not null,
  note            text not null default '' check (char_length(note) <= 200),
  is_private      boolean not null default true,
  captured_at     timestamptz not null default timezone('utc', now()),
  created_at      timestamptz not null default timezone('utc', now())
);

create index if not exists idx_progress_photos_user_date
  on public.progress_photos (user_id, local_date desc, captured_at desc);

alter table public.progress_photos enable row level security;

drop policy if exists "progress_photos_all_own" on public.progress_photos;
create policy "progress_photos_all_own"
  on public.progress_photos for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on table public.progress_photos to authenticated;

-- ---------------------------------------------------------------------
-- 2. Private Supabase Storage Bucket & Owner-Only Policies
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'progress-photos',
  'progress-photos',
  false,
  5242880, -- 5 MB max
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "progress_photos_storage_select_own" on storage.objects;
create policy "progress_photos_storage_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "progress_photos_storage_insert_own" on storage.objects;
create policy "progress_photos_storage_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "progress_photos_storage_delete_own" on storage.objects;
create policy "progress_photos_storage_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
