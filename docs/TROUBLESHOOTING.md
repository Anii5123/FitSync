# FitSync — Troubleshooting Runbook & Lessons Learned

> Living log of real issues encountered, root causes, and exact fixes. Check here first whenever something fails in local dev, Supabase, or Vercel production.

---

## Resolved Incidents Log

### 1. `permission denied for table profiles / weight_logs / body_measurements` (Error `42501`)
- **When:** Saving Onboarding or Progress logs after initial migrations (`0001`–`0006`).
- **Root Cause:** Newer Supabase projects may require explicit Postgres `GRANT` statements to the `authenticated` role on tables created via SQL Editor. RLS filters *rows*, while `GRANT` allows accessing the *table* at all.
- **Fix:** Run [`supabase/migrations/0007_fix_grants_and_mixed_diet.sql`](../supabase/migrations/0007_fix_grants_and_mixed_diet.sql).
- **Prevention:** Every future migration creating a table MUST include explicit `GRANT ... TO authenticated;` statements alongside RLS policies.

### 2. `ERROR: 42P01: relation "public.profiles" does not exist`
- **When:** Running `0001_phase_1_1_foundation.sql` in Supabase SQL Editor.
- **Root Cause:** The `organizations_select_own` RLS policy queried `public.profiles` before `create table public.profiles` ran.
- **Fix:** Moved `organizations_select_own` below `create table public.profiles` (`73d56d5`).
- **Prevention:** Declare all tables in a migration first, then attach cross-table RLS policies.

### 3. Slow page loads / slow tab navigation on Vercel
- **When:** Initial production deployment on Vercel.
- **Root Causes:**
  1. Supabase DB was in **Mumbai (`ap-south-1`)**, while Vercel Functions defaulted to **US East (`iad1`)** (~250ms per round-trip).
  2. Duplicate `supabase.auth.getUser()` calls per navigation (middleware + layout + page).
  3. Eager Recharts import made `/dashboard` `261 kB` First Load JS.
  4. No `loading.tsx` skeleton feedback during SSR navigation.
- **Fix (`f24e609`):** Added `vercel.json` (`"regions": ["bom1"]`), request-scoped `cache()` in `src/lib/supabase/auth.ts`, cookie fast path in `middleware.ts`, `src/app/(app)/loading.tsx`, and lazy-loaded `TrendCharts` (`/dashboard` dropped `261 kB → 119 kB`).

### 4. `Module not found: Can't resolve 'react-is'` during Next.js build
- **When:** Building after installing `recharts` v3 with React 19 (`--legacy-peer-deps`).
- **Fix:** Explicitly installed `react-is@^19.1.0` in `dependencies` (`225b801`).

### 5. `Failed to fetch Inter from Google Fonts` during offline/sandboxed build
- **When:** Running `next build` in an environment without outbound internet.
- **Fix:** Replaced `next/font/google` with a clean system font stack in `src/app/layout.tsx` and `src/app/globals.css` (`066d82e`).

### 6. `npm.ps1 cannot be loaded because running scripts is disabled` (Windows PowerShell)
- **Root Cause:** Windows PowerShell execution policy restricts `.ps1` shims.
- **Fix:** Run `npm.cmd` (and `npx.cmd`) instead of `npm` inside PowerShell.

### 7. Large Photo Uploads Failing on Server Action (`1 MB` / `4.5 MB` Limit)
- **Root Cause:** Next.js Server Actions default to a `1 MB` body limit, and Vercel Serverless Functions cap request payloads at `4.5 MB`.
- **Fix:** Set `experimental.serverActions.bodySizeLimit: "6mb"` in `next.config.ts` and enforce a `4 MB` limit in `uploadProgressPhotoAction` (`src/app/(app)/progress/photos-actions.ts`).

---

## Common Operational Issues — Quick Fixes

### Auth Emails Not Arriving or Opening `localhost:3000`
1. Check **Supabase → Authentication → Emails → SMTP Settings**: confirm `smtp.gmail.com`, port `587`, Gmail address, and 16-char **App Password** (no spaces).
2. Check **Supabase → Authentication → URL Configuration**:
   - Site URL: `https://fitsync-chi-ten.vercel.app`
   - Redirect URLs: `https://fitsync-chi-ten.vercel.app/**` and `http://localhost:3000/**`
3. Check Vercel env vars: `NEXT_PUBLIC_APP_URL` is inlined **at build time** — always trigger a redeploy after changing it.
4. For Node/app SMTP (`src/modules/mailer`): **port `587` requires `SMTP_SECURE="false"`**, while **port `465` requires `SMTP_SECURE="true"`**.

### Friends Get a "Log in to Vercel" Screen
- **Cause:** Vercel's default **SSO / Vercel Authentication** (`Deployment Protection`) is enabled on new projects.
- **Fix:** **Vercel Dashboard → `fitsync` → Settings → Deployment Protection → disable Vercel Authentication**.

### Supabase Project Suddenly Returns Connection Errors After a Week Off
- **Cause:** Supabase free-tier projects auto-pause after 7 days of inactivity.
- **Fix:** Open Supabase Dashboard → click **Restore project** (takes ~2 min). Upgrade to Supabase Pro before onboarding paying gym clients.

### `column daily_summaries.day_mode does not exist`
- **Cause:** Code deployed (`acbd5ee`) before running migration `0008`.
- **Fix:** Run `supabase/migrations/0008_day_mode.sql` in **Supabase → SQL Editor**.

### Checking Live Production Errors
- Open **Vercel Dashboard → `fitsync` → Logs** (filter `level:error`).
- Verify `GET https://fitsync-chi-ten.vercel.app/api/health` returns `{ "status": "ok" }`.

### Emergency Secret Rotation
If any key is accidentally exposed or shared:
1. **Supabase:** Settings → API Keys → roll/rotate secret key → update `.env.local` & Vercel env vars → redeploy.
2. **Gmail SMTP:** Google Account → Security → App passwords → delete old password, generate new 16-char password → update Supabase SMTP, `.env.local`, and Vercel.
3. **Gemini AI:** Google AI Studio → revoke old key, generate new key → update `.env.local` & Vercel.

---

## Weekly Digest Cron & Data Export (Phase 2.6)
- **`notification_prefs_json` column missing:** Run `supabase/migrations/0013_phase_2_6_notifications_reports.sql` in Supabase SQL Editor.
- **Test weekly digest manually without waiting for Sunday:** Open `/settings` → **Send Test Weekly Digest**, or call `GET /api/cron/weekly-digest` with header `Authorization: Bearer <CRON_SECRET>`.
- **Duplicate digest prevention:** `digest_logs` enforces `unique (user_id, week_start)` so retries never double-send for the same week.
- **Account deletion cleanup:** `deleteAccountAction` deletes all objects in `progress-photos/{user_id}/` before calling `admin.auth.admin.deleteUser(user_id)` (which cascades all `public.*` rows).
