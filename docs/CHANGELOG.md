# FitSync — Changelog

All notable technical changes are recorded here with their Git commit references.

---

## [MVP 3 — In Progress]

### Added
- **Phase 3.3 — White-Label Branding & Admin Panel (`/admin`):** `0019_phase_3_3_branding_admin.sql` (immutable `audit_logs`, `adaptive_rule_settings` seeded with all 7 rules, `PLATFORM_ADMIN` global food/exercise RLS); branding validator & tests (`src/modules/tenant/branding{.test,}.ts`); `/admin` console (Branding, Adaptive Rules, Global Catalog, Audit Logs); live white-label org logo/name/accent badge in sidebar + middleware `"/admin"`.
- **Phase 3.2 — Coach / Trainer Workspace (`/trainer`):** `0018_phase_3_2_coach_workspace.sql` (`coach_clients` with `share_weight`/`share_meals` default OFF, `coach_plan_assignments`, privacy-safe `get_coach_client_metrics()` RPC); risk classification helper & tests (`src/modules/trainer/insights{.test,}.ts`); trainer roster with 7d adherence, missed workouts, streak breaks & plateau flags; 1-tap Push Plan / Dated Nutrition Target / Coach Note modal; client consent toggles & approval inbox; sidebar & middleware wiring.
- **Phase 3.1 — Multi-Tenancy, Role System & Gym Invite Links:** `0017_phase_3_1_multitenancy.sql` (`org_invites`, `is_platform_admin()`/`is_gym_admin_of()`, strict same-org staff RLS, atomic RPCs `create_organization`, `get_invite_preview`, `accept_org_invite`, `get_my_org_members`, `update_org_member_role`, `remove_org_member`); RBAC helper & tests (`src/modules/tenant/rbac{.test,}.ts`); `/org` gym workspace (create/join/invite links/roster/roles); public `/join/[code]` invite landing page; role badge & `Gym / Org` nav item in sidebar + `"/org"` in middleware.

---

## [MVP 2 — Complete]

### Security
- **Medium/Low Audit Polish (`0016_polish_and_ai_cache.sql`):** Persisted cached AI coach explanations (`ai_explanation_json`) on `/coach`; logged failed Gemini calls on swap/explain to `ai_usage_logs`; added >= 2-char SQL guard on `search_buddies()` & visibility check on `reactions` INSERT; allowed failed weekly digests to retry and paginated `listUsers()`; paginated `progress-photos` Storage purge on account deletion; expanded `/api/export` with social/group/challenge data & `_warnings`; updated `/api/health` (`phase: "mvp-2"`, `ai`, `googleHealth`); added baseline HTTP security headers in `next.config.ts`.
- **High-Priority Hardening & Data Accuracy Batch:** HTML-escaped buddy invite email fields (`sendFriendInviteEmailAction`); extracted shared `refreshDailySummary()` (`src/modules/habits/summary.ts`) and wired it into meal logging, AI meals, workout completion, and Google Health step sync (keeps `/reports`, digests, streaks & leaderboards accurate); added `"/reports"` to middleware `PROTECTED_PREFIXES`; added rollback/error guards to group/challenge creation, `logMissedMealAdaptationAction`, and meal `ensureMealLog` flows; validated `localDate` in `logAiParsedItemsAction`.
- **Critical RLS & Buddy Request Hardening (`0015_fix_critical_rls.sql`):** Blocked requester self-accepting pending buddy requests (both RLS and `respondBuddyRequestAction`); blocked unauthorized `group_members` joins and `role='owner'` self-escalation (invite-code RPC required for non-creators); required `can_view_challenge(challenge_id)` when inserting into `challenge_participants`.

### Added
- **Phase 2.1 (MVP 2 Complete) — Activity Sync Adapter & Optional Google Health API v4:** `external_connections` service-role-only table (`0014_phase_2_1_external_connections.sql`); AES-256-GCM token crypto (`src/lib/crypto.ts` + tests); pure step precedence adapter (`src/modules/activity/adapter.ts` + tests ensuring manual entries never get overwritten); Google Health v4 OAuth connect/callback + `dailyRollUp` sync (`sync.ts`, `google-health.ts`); `/api/cron/step-sync` (every 6h in `vercel.json`); Connect / Sync Now / Disconnect controls on `/settings`.
- **UI & Navigation Redesign:** Replaced crowded single-line top navbar with a responsive SaaS shell (`AppShell` in `src/components/layout/app-nav.tsx`): fixed grouped left sidebar (`Core`, `Social & Insights`, `Account`) with user footer on desktop (`lg+`), slim contextual breadcrumb header, uncluttered mobile top bar with slide-over drawer for all 10 routes, safe-area 5-tab mobile bottom nav, `overflow-x: clip` layout stability, `print:hidden` chrome for clean `/reports` PDFs, and mobile stepper/grid polish.
- **Phase 2.6 — Weekly Reports, Digest Email, Privacy Export & Account Deletion:** `notification_prefs_json` & `digest_logs` (`0013_phase_2_6_notifications_reports.sql`); pure report engine (`src/modules/reports/{aggregate,loader,email-template}.ts` + tests); `/reports` (7d/30d toggle, print/PDF-ready); `/api/cron/weekly-digest` (`CRON_SECRET`-guarded, idempotent, scheduled Sunday 08:00 `Asia/Kolkata` in `vercel.json`); `/api/export` full JSON export; `/settings` (notification toggles, test digest button, permanent account deletion purging `progress-photos` Storage objects).
- **Phase 2.5 — Gemini AI Coach Layer (Quota-Guarded):** `ai_usage_logs` (`0012_phase_2_5_ai_usage_logs.sql`); zero-dependency Gemini REST client (`gemini.ts`) with Zod schemas, safety system prompts & daily quota guard (`quota.ts` + tests); **AI Quick Log** natural-language Indian meal parser + **Smart Swap** in `/nutrition`; **Explain with AI** button on deterministic cards in `/coach`.
- **Phase 2.4 — Private Progress Photos & Strength Analytics:** `progress_photos` table + private `progress-photos` Supabase Storage bucket + owner-only storage RLS (`0011_phase_2_4_progress_photos.sql`); server-side 5-min signed URLs, side-by-side comparison, hard Storage delete on removal; body measurement & movement-pattern est. 1RM charts (`analytics.ts` + unit tests, 33/33 passing).
- **Phase 2.3 — Private Groups, Challenges & Streaks:** `groups`, `group_members`, `challenges`, `challenge_participants`, recursion-safe RLS helpers, `join_group_by_code` & live `get_challenge_leaderboard` RPCs (`0010_phase_2_3_groups_challenges.sql`); `/challenges` UI (active leaderboards, 1-tap healthy templates, custom walk challenge, private groups with invite codes, milestone badges); `templates.ts` + unit tests (31/31 passing).
- **Phase 2.2 — Buddy Connect & Privacy Engine:** `buddy_connections`, `buddy_sharing_settings` (sensitive defaults strictly `false`), `activity_feed`, `reactions`, auto-seed default sharing trigger, `SECURITY DEFINER` RPCs (`search_buddies`, `get_buddy_shared_progress`, `get_my_buddy_profiles`) in `0009_phase_2_2_buddy_connect.sql`; `/buddies` UI (My Circle, Activity Feed with cheers, Username Search & Gmail SMTP Email Invites); `privacy.ts` + unit tests (28/28 passing).

---

## [MVP 1 + Polish] — 2026-12-22

### Added
- **`acbd5ee`** — 1-Tap **Today's Mode** (`normal | travel | busy | wfh`) on `/dashboard` & `/coach`, `day-mode.ts` + unit tests, migration `0008_day_mode.sql`.
- **`225b801`** — **Phase 1.6 (MVP 1 complete):** `activity_logs`, `sleep_logs`, `hydration_logs`, `daily_summaries` (`0006`), daily completion % + consistency streak scoring + tests, Quick Habits Bar, Recharts trend charts (Weight, Waist, Steps, Protein), PWA `manifest.json` & `icon.svg`. Deployed live to Vercel (`https://fitsync-chi-ten.vercel.app`).
- **`dc82f1f`** — **Phase 1.5:** Deterministic Adaptive Rule Engine (7 safety-first rules + unit tests), `recommendations` & `recommendation_actions` (`0005`), `/coach` UI with Missed Meal Helper & Short-on-Time Workout Compressor.
- **`4b68d92`** — **Phase 1.4:** Workouts schema (`0004`), 66-exercise seed (`002_exercises.sql`) with Home/Gym equipment tags + 3 ranked swaps per exercise, starter plans, mobile Workout Runner with rest timer, `/workouts` page.
- **`3fc9713`** — **Phase 1.3:** Nutrition schema (`0003`), 161 Indian staple foods seed (`001_indian_foods.sql`) with household servings (`katori`, `roti`, `piece`, `tbsp`), dated `nutrition_targets`, meal plans, saved combos, custom foods, 1-tap logging at `/nutrition`.
- **`0385ce2`** — **Phase 1.2:** Onboarding & Baseline schema (`0002`), canonical metric unit & timezone helpers + unit tests, 5-step `/onboarding` wizard, `/progress` tracking page with append-only baseline snapshots, desktop/mobile navigation shell.
- **`066d82e`** — **Phase 1.1:** Next.js 15 + TypeScript + Tailwind v4 scaffold, Supabase SSR + RLS foundation (`0001`), swap-ready Gmail SMTP adapter, Auth pages, `/api/health`, Vitest setup, `docs/BLUEPRINT.md`, `docs/PLANNING.md`, and `docs/FitSync_Project_Blueprint.pdf`.

### Changed / Fixed
- **`f24e609`** — **Performance:** Pinned Vercel Functions to Mumbai (`bom1`) via `vercel.json`, deduplicated `getUser()` with React `cache()`, added middleware cookie fast path, added `loading.tsx` skeleton, and lazy-loaded Recharts (`/dashboard` First Load JS: `261 kB → 119 kB`).
- **`317772d`** — Redirected signup directly to `/login?registered=1`; added `'mixed'` (Veg + Non-Veg days) dietary preference across UI, Coach rules, and DB; added `0007_fix_grants_and_mixed_diet.sql` to fix Supabase `42501 permission denied` errors and make `profiles` UPDATE policy recursion-safe.
- **`73d56d5`** — Supported Supabase's new `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY` names alongside legacy names; fixed `0001` RLS policy declaration order (`42P01`); ignored `pass` in `.gitignore`.
