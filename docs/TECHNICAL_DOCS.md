# FitSync — Technical Architecture & Engineering Documentation

> **Audience:** Developers, future contributors, freelance clients, and operations owners.
> **Purpose:** Single source of truth for **what is actually built**, how it works technically, how to maintain it, and how to deploy or hand it off cleanly.
>
> **Last Updated:** December 22, 2026 · **Current Release:** MVP 1 + Quick Polish (`acbd5ee`)

---

## 1. Live Environments & Infrastructure

| Resource | Details |
|---|---|
| **Repository** | `https://github.com/Anii5123/FitSync` (branch: `main` — auto-deploys to Vercel) |
| **Hosting / Compute** | Vercel Project `fitsync` (`prj_VZv5vgyt0JdAB51CatUG9yYENGx5`) · Region: **`bom1` (Mumbai, India)** |
| **Production URL** | `https://fitsync-chi-ten.vercel.app` *(team alias: `https://fitsync-anii8453.vercel.app`)* |
| **Database & Auth** | Supabase Project `FitSync` (`kotaogclpvbovqdwgfgx`) · Region: **`ap-south-1` (Mumbai, India)** |
| **Email (SMTP)** | Personal Gmail SMTP (`smtp.gmail.com:587`, STARTTLS) — swap-ready adapter for Brevo/Resend in MVP 3 |
| **Framework** | Next.js `15.5.31` (App Router, React 19, TypeScript strict), Tailwind CSS v4, Recharts v3, Zod, Vitest |

> **Why `bom1` + `ap-south-1`?** Placing Vercel Functions in Mumbai alongside Supabase Mumbai reduces per-query database latency from ~250ms (US East `iad1`) to single-digit milliseconds.

---

## 2. Request Flow & Performance Architecture

```text
Browser / Mobile PWA
   │
   ▼
src/middleware.ts  (-> src/lib/supabase/middleware.ts)
   ├── Public/API route?        ──► Pass through immediately (0 network calls)
   ├── Protected, no sb-cookie? ──► 307 redirect to /login?next=... (0 network calls)
   ├── Auth page, no sb-cookie? ──► Render immediately (0 network calls)
   └── Auth cookie present?     ──► Refresh session via supabase.auth.getUser()
   │
   ▼
src/app/(app)/layout.tsx  (Server Component)
   ├── Calls getCurrentUser()   ──► Wrapped in React cache() (1 Auth call per render)
   └── Renders DesktopNav + MobileBottomNav + AppLoading skeleton fallback
   │
   ▼
Feature Page (Server Component, e.g., /dashboard, /nutrition, /workouts, /coach, /progress)
   ├── Reuses cached getCurrentUser() (0 extra Auth round-trips)
   ├── Queries Supabase in parallel via Promise.all(...)
   └── Sends minimal DTOs to Client Component (Recharts lazy-loaded via next/dynamic)
```

### Key Performance Decisions
- **`vercel.json`** pins serverless functions to `bom1`.
- **`src/lib/supabase/auth.ts`** uses React `cache()` to deduplicate `getUser()` between layout and page.
- **`src/app/(app)/loading.tsx`** renders an instant dark skeleton while Server Components stream.
- **`src/components/charts/lazy-trend-charts.tsx`** lazy-loads Recharts (`ssr: false`), keeping `/dashboard` First Load JS around `~121 kB` instead of `261 kB`.
- **Fonts:** Uses a local system font stack in `globals.css` (zero build-time dependency on `fonts.googleapis.com`).

---

## 3. Module-by-Module Technical Reference

### 3.1 Authentication & Account Lifecycle
- **Routes:** `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`
- **Actions:** `src/app/(auth)/actions.ts` (`loginAction`, `registerAction`, `forgotPasswordAction`, `resetPasswordAction`, `signOutAction`)
- **Validation:** Zod schemas (`email`, `password` min 8 on register/reset, `username` `^[a-z0-9_]{3,30}$`)
- **Signup behavior:** Signs out any auto-created session and redirects directly to **`/login?registered=1`** so users land cleanly on Login with a confirmation banner.
- **Open-redirect protection:** Both `callback/route.ts` and `loginAction` allow only internal paths starting with `/` (rejecting `//`).
- **SMTP Mailer Adapter:** `src/modules/mailer/index.ts` (Nodemailer). Switch providers in MVP 3 via `SMTP_*` env vars only.

### 3.2 Supabase Client Architecture
| File | Context | Key Used | Notes |
|---|---|---|---|
| `src/lib/supabase/client.ts` | Browser / Client Components | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` *(fallback: `NEXT_PUBLIC_SUPABASE_ANON_KEY`)* | Subject to RLS |
| `src/lib/supabase/server.ts` | Server Components / Actions / Route Handlers | Publishable / Anon key + SSR cookies | Subject to RLS; `CookieOptions` typed explicitly |
| `src/lib/supabase/admin.ts` | Server-only privileged tasks | `SUPABASE_SECRET_KEY` *(fallback: `SUPABASE_SERVICE_ROLE_KEY`)* | Throws if imported in browser; bypasses RLS — use sparingly |
| `src/lib/supabase/auth.ts` | Server Components | Uses `server.ts` | Request-scoped `cache()` wrapper |
| `src/lib/supabase/middleware.ts` | Edge Middleware | Publishable / Anon key | Cookie fast path skips unnecessary network checks |

### 3.3 Onboarding & Body Transformation (`/onboarding`, `/progress`)
- **Files:** `src/modules/fitness/schemas.ts`, `src/app/(app)/onboarding/{page,actions}.ts`, `src/app/(app)/progress/{page,actions}.ts`, `src/components/onboarding/onboarding-wizard.tsx`, `src/components/progress/progress-client.tsx`
- **Canonical Units Rule:**
  - Postgres **always stores metric** (`weight_kg`, `height_cm`, `value_cm`, `water_ml`, `sleep_minutes`).
  - UI converts at the edge via `src/lib/units.ts` (`kg ↔ lb`, `cm ↔ in`). Supports mixed Indian preferences (`kg` weight, `cm` height, `in` waist).
- **Timezone Rule:**
  - Local calendar dates (`YYYY-MM-DD`) and hours are computed strictly in `profiles.timezone` (default `Asia/Kolkata`) via `src/lib/dates.ts` — preventing UTC midnight rollover bugs.
- **Diet Types:** `'mixed'` (Veg & Non-Veg days each week), `'vegetarian'`, `'eggetarian'`, `'non_vegetarian'`.
- **Immutable Baselines:** `fitness_baselines` has **no UPDATE grant/policy** — users append new snapshots (`Week 1 Check-in`, etc.) without overwriting their original starting point.

### 3.4 Nutrition & Indian Food DB (`/nutrition`)
- **Files:** `src/modules/nutrition/{schemas,calc}.ts`, `src/app/(app)/nutrition/{page,actions}.ts`, `src/components/nutrition/nutrition-client.tsx`
- **Seed Data:** `supabase/seed/001_indian_foods.sql` (**161 Indian staple foods** with realistic cooked macros per 100g + household servings: `katori`, `roti`, `bhakri`, `piece`, `tbsp`, `cup`, `glass`, `scoop`, `100 g`).
- **Dated Targets:** `nutrition_targets` uses `(effective_from, effective_to)` so editing targets today never alters historical reports.
- **Snapshot Integrity:** `meal_log_items` stores `food_name_snapshot`, `serving_name_snapshot`, `grams`, and calculated macros at log time.
- **Fast Logging Actions:** `logPlannedMealAction` (1-tap "Ate planned"), `copyYesterdayMealAction`, `markMealStatusAction` (`skipped` / `delayed`), `saveCurrentMealAsComboAction`, `logSavedComboAction`, `createCustomFoodAction`.
- **Safety Floor:** `estimateDefaultTargets()` enforces minimum safe calories (`>= 1350 kcal` fat loss, `>= 1450 kcal` recomposition).

### 3.5 Workouts & Gym-to-Home Engine (`/workouts`)
- **Files:** `src/modules/workouts/{schemas,helpers}.ts`, `src/app/(app)/workouts/{page,actions}.ts`, `src/components/workouts/workouts-client.tsx`
- **Seed Data:** `supabase/seed/002_exercises.sql` (**66 foundational exercises**, tagged by `movement_pattern` + Home/Gym `exercise_equipment` + **3 ranked `exercise_alternatives`** prioritizing bodyweight and `5 kg` dumbbell swaps).
- **Starter Plans:** `home_full_body_3`, `home_dumbbells_4`, `gym_upper_lower_4`.
- **Strength Tracking:** `exercise_sets` stores `weight_kg`, `reps`, `rpe`, and `movement_pattern_snapshot` for future cross-equipment progression charts. `estimate1RM()` uses Epley formula.
- **Rest Timer:** Client-side countdown timer auto-triggered on `+ Log Set` with `+15s` and `Skip`.

### 3.6 Deterministic Adaptive Rule Engine (`/coach`)
- **Files:** `src/modules/adaptive-engine/{types,rules}.ts`, `src/app/(app)/coach/{page,actions}.ts`, `src/components/coach/coach-client.tsx`
- **Design:** Pure, side-effect-free TypeScript functions (zero LLM calls). Every recommendation sets `requiresApproval: true` and writes user decisions to `recommendation_actions`.
- **Implemented Rules (7):**
  1. `MISSED_MEAL` — Guides skipped/delayed meals cleanly; explicitly forbids meal doubling or starvation (`policy: "no_starvation_no_doubling"`).
  2. `LOW_PROTEIN` — Fires at `localHour >= 17` when `< 70%` target; filters suggestions by `diet_type` (including balanced veg/egg/non-veg for `'mixed'`) and `allergies`.
  3. `SHORT_WORKOUT` — `compressWorkoutPlan()` prioritizes compound lifts first, trims accessories/sets, tightens rest, logs `was_adapted = true`.
  4. `EQUIPMENT_SWAP` — Flags planned lifts incompatible with saved user equipment.
  5. `POOR_SLEEP` — Triggers when sleep `< 330 min` (5.5 hrs); suggests lower RPE or trimming 1 set.
  6. `LOW_STEPS` — Fires at `localHour >= 17` when `< 50%` target; suggests a 15–20 min walk (`policy: "no_step_debt"`).
  7. `WEIGHT_PLATEAU` — Triggers over `14+ day` span with `< 0.25 kg` delta (`autoCutCalories: false`).

### 3.7 Habits, Daily Score, Streaks & Today's Mode (`/dashboard`)
- **Files:** `src/modules/habits/{scoring,day-mode}.ts`, `src/app/(app)/dashboard/{page,actions}.ts`, `src/components/dashboard/{quick-habits-bar,day-mode-selector}.tsx`, `src/components/charts/{trend-charts,lazy-trend-charts}.tsx`
- **Daily Completion Score (0–100):** Meals (20) + Protein (20) + Steps (20) + Water (15) + Sleep (10) + Workout (15).
- **Consistency Streak:** Counts consecutive days `>= 45%` completion in user's local timezone; if today is still in progress, counts backward from yesterday so mornings don't break streaks.
- **Today's Mode (`day_mode`):** `normal | travel | busy | wfh` stored on `daily_summaries` — `travel` surfaces portable snack tips; `busy` auto-defaults the `/coach` compressor to `25 min`.
- **Step Sync Readiness:** `activity_logs` stores `source` (`'manual' | 'google_health'`) and `is_manual_override` so Phase 2.1 sync never double-counts or overwrites manual edits.

### 3.8 PWA & UI Shell
- **Files:** `public/manifest.json`, `public/icon.svg`, `src/app/layout.tsx`, `src/components/layout/app-nav.tsx`, `src/app/(app)/layout.tsx`
- **Navigation:** 6 tabs on desktop (`Dashboard`, `Nutrition`, `Workouts`, `Coach`, `Progress`, `Profile`); 5 tabs on mobile bottom bar (`Home`, `Meals`, `Train`, `Coach`, `Progress`) + mobile `Profile` button in top header.

---

## 4. Database Migrations & Seed Registry

Run strictly in this order inside **Supabase → SQL Editor** for any fresh environment (e.g., staging or a gym client's dedicated Supabase project):

| Order | File | Purpose |
|---|---|---|
| 1 | `supabase/migrations/0001_phase_1_1_foundation.sql` | `user_role` enum, `organizations`, `profiles`, `user_consents`, auto-profile signup trigger, RLS |
| 2 | `supabase/migrations/0002_phase_1_2_onboarding_baseline.sql` | `fitness_profiles`, append-only `fitness_baselines`, `weight_logs`, `body_measurements`, `fitness_goals`, RLS |
| 3 | `supabase/migrations/0003_phase_1_3_nutrition.sql` | `food_items`, `food_servings`, `nutrition_targets`, `meal_plans`, `meal_plan_items`, `saved_meals`, `meal_logs`, `meal_log_items`, RLS |
| 4 | `supabase/seed/001_indian_foods.sql` | Seeds **161 Indian staple foods** + servings *(idempotent)* |
| 5 | `supabase/migrations/0004_phase_1_4_workouts.sql` | `exercises`, `exercise_equipment`, `exercise_alternatives`, `workout_plans`, `workout_days`, `workout_exercises`, `workout_sessions`, `exercise_sets`, RLS |
| 6 | `supabase/seed/002_exercises.sql` | Seeds **66 exercises**, equipment tags, and **3 ranked swaps each** *(idempotent)* |
| 7 | `supabase/migrations/0005_phase_1_5_adaptive_engine.sql` | `recommendations`, immutable `recommendation_actions`, RLS |
| 8 | `supabase/migrations/0006_phase_1_6_habits_daily_summary.sql` | `activity_logs`, `sleep_logs`, `hydration_logs`, `daily_summaries`, RLS |
| 9 | `supabase/migrations/0007_fix_grants_and_mixed_diet.sql` | Explicit `GRANT` privileges to `authenticated`, recursion-safe `profiles` UPDATE policy helpers, `'mixed'` diet constraint |
| 10 | `supabase/migrations/0008_day_mode.sql` | Adds `day_mode` column (`normal|travel|busy|wfh`) to `daily_summaries` |
| 11 | `supabase/migrations/0009_phase_2_2_buddy_connect.sql` | `buddy_connections`, `buddy_sharing_settings`, `activity_feed`, `reactions`, auto-seed default privacy trigger, `SECURITY DEFINER` RPCs (`search_buddies`, `get_buddy_shared_progress`, `get_my_buddy_profiles`) |
| 12 | `supabase/migrations/0010_phase_2_3_groups_challenges.sql` | `groups`, `group_members`, `challenges`, `challenge_participants`, recursion-safe helpers (`is_group_member`, `can_view_challenge`), `join_group_by_code` & live `get_challenge_leaderboard` RPCs |
| 13 | `supabase/migrations/0011_phase_2_4_progress_photos.sql` | `progress_photos` table + private `progress-photos` Supabase Storage bucket (5 MB DB limit; 4 MB app limit for Vercel payload safety, images only) + owner-only storage RLS policies |
| 14 | `supabase/migrations/0012_phase_2_5_ai_usage_logs.sql` | `ai_usage_logs` table + RLS + grants for per-user daily Gemini API quota enforcement |
| 15 | `supabase/migrations/0013_phase_2_6_notifications_reports.sql` | `notification_prefs_json` on `profiles` + `digest_logs` idempotency table + RLS/grant |
| 16 | `supabase/migrations/0014_phase_2_1_external_connections.sql` | `external_connections` (service-role only, AES-256-GCM OAuth tokens, direct `anon`/`authenticated` access revoked) |
| 17 | `supabase/migrations/0015_fix_critical_rls.sql` | Hardens `buddy_connections` (only `receiver_id` can accept), `group_members` (blocks invite bypass / `owner` self-escalation), and `challenge_participants` (requires `can_view_challenge`) |
| 18 | `supabase/migrations/0016_polish_and_ai_cache.sql` | Caches `ai_explanation_json` on `recommendations`, adds >= 2-char SQL guard on `search_buddies()`, tightens `reactions` INSERT visibility check |
| 19 | `supabase/migrations/0017_phase_3_1_multitenancy.sql` | MVP 3 multi-tenancy: `org_invites`, `is_platform_admin()`/`is_gym_admin_of()`, cross-tenant org/profile RLS, atomic `create_organization`, `get_invite_preview`, `accept_org_invite`, `get_my_org_members`, `update_org_member_role`, `remove_org_member` RPCs |
| 20 | `supabase/migrations/0018_phase_3_2_coach_workspace.sql` | `coach_clients` (consent flags default OFF), `coach_plan_assignments` (approval inbox), privacy-safe `get_coach_client_metrics()` RPC |
| 21 | `supabase/migrations/0019_phase_3_3_branding_admin.sql` | Immutable `audit_logs`, global `adaptive_rule_settings` toggles, `PLATFORM_ADMIN` global food/exercise catalog RLS |
| 22 | `supabase/migrations/0020_phase_3_5_subscriptions.sql` | Seat-based gym `subscriptions` billing table (read own org admin; writes strictly `PLATFORM_ADMIN` / `service_role`) |
| 23 | `supabase/migrations/0021_mvp3_critical_and_high_fixes.sql` | Column-level consent guard trigger on `coach_clients`, blocks silent org switching in `accept_org_invite()`, ends stale coach links on `remove_org_member()`, per-client timezone in `get_coach_client_metrics()` |
| 24 | `supabase/migrations/0022_mvp3_medium_and_low_polish.sql` | Strict slug regex in `create_organization()` and immutable guard trigger on `org_invites` (`uses_count`, `invited_role`, `code`, `organization_id`) |
| 25 | `supabase/migrations/0023_multi_goals.sql` | Expands `fitness_goals` with `title`, `start_value`, `current_value`, `notes`, and new goal types (`dumbbell_weight`, `weekly_workouts`, `daily_protein`, `daily_sleep`, `custom`) |
| 26 | `supabase/migrations/0024_razorpay_payments.sql` | Immutable-to-client `payment_orders` ledger for Razorpay gym plan checkout & webhooks (service-role writes only) |

> **Important Postgres Rule for Future Migrations:** Always include **both** `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` + policies **AND** explicit `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE ... TO authenticated;` (omit `UPDATE`/`DELETE` for append-only tables).

---

## 5. Environment Variables Reference

| Variable | Visibility | Used In | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Plain (public) | Client + Server | FitSync Supabase URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Plain (public) | Client + Server | Preferred key (`sb_publishable_...`); legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` also accepted |
| `SUPABASE_SECRET_KEY` | **Sensitive (server)** | Server-only (`admin.ts`) | Never prefix with `NEXT_PUBLIC_`; legacy `SUPABASE_SERVICE_ROLE_KEY` also accepted |
| `NEXT_PUBLIC_APP_URL` | Plain (public) | Auth redirects | Inlined at **build time** — redeploy after changing! |
| `CRON_SECRET` | **Sensitive (server)** | Phase 2+ cron routes | Random hex string |
| `TOKEN_ENCRYPTION_KEY` | **Sensitive (server)** | Phase 2.1 Google Health | 32-byte (64-char) hex for AES-256-GCM |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | Plain | `src/modules/mailer` | Port **`587` → `SMTP_SECURE=false`** · Port **`465` → `SMTP_SECURE=true`** |
| `SMTP_USER` / `SMTP_FROM` | Plain | `src/modules/mailer` | Gmail address + `"FitSync <...>"` |
| `SMTP_PASS` | **Sensitive (server)** | `src/modules/mailer` | 16-char Google App Password (no spaces) |
| `GEMINI_API_KEY` | **Sensitive (server)** | Phase 2.5 | Unused until AI parser is implemented |
| `AI_DAILY_USER_LIMIT` | Plain | Phase 2.5 | Default `15` requests/user/day |

---

## 6. Security & Data Integrity Rules
1. **RLS + GRANT dual layer:** Every user table enforces `auth.uid() = user_id` (or parent ownership join).
2. **Role & tenant escalation blocked:** `profiles_update_own` verifies `role = public.current_user_role()` and `organization_id` unchanged via `SECURITY DEFINER` helpers.
3. **Append-only history:** `fitness_baselines` and `recommendation_actions` cannot be overwritten via client SDK.
4. **No secrets in Git:** `.env.local`, `.env`, and `pass` are ignored in `.gitignore`.
5. **Health safety guardrails:** Deterministic rules enforce calorie floors, no meal doubling, no step debt, and explicit user approval.

---

## 7. Local Commands & Release Process

```powershell
# Local dev
npm.cmd run dev

# Verification gate before committing
npm.cmd run typecheck
npm.cmd test
npm.cmd run build

# Deploy (pushing to main triggers automatic Vercel bom1 production deploy)
git push
```

### Health Check Endpoint
`GET /api/health` returns JSON confirming service health and whether Supabase and SMTP env vars are configured (no secret values exposed).

### Rollback Procedure
In **Vercel → Project `fitsync` → Deployments**, select the previous known-good `READY` deployment → **⋮ → Instant Rollback**.

---

## 8. Handover / Freelance Gym Deployment Checklist
To spin up an isolated instance for a paying gym client:
1. Create a new Supabase project (`ap-south-1`).
2. Run migrations `0001` → `0024` and seeds `001` → `002` in order.
3. Configure custom SMTP (Brevo/Resend with client domain SPF/DKIM/DMARC) in Supabase Auth & Vercel.
4. Fork/deploy repo to Vercel (`bom1`) with the client's env vars + custom domain.
5. Set Supabase **Auth → URL Configuration** Site URL & Redirect URLs to the client's domain.
6. Upgrade client's Supabase project to **Pro** (automated daily backups + no 7-day pausing).
