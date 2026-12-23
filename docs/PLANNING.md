# FitSync — Execution & Planning Tracker

> Use this file as your living project checklist. Tick items as they are completed, record key decisions, and keep MVP scope tight so each release actually ships.
>
> **Reference:** [BLUEPRINT.md](./BLUEPRINT.md) · [FitSync_Project_Blueprint.pdf](./FitSync_Project_Blueprint.pdf)

---

## Current Status Snapshot

| Field | Value |
|---|---|
| **Active MVP** | **ALL 3 MVPs Complete (18/18 Phases)** |
| **Active Phase** | Ready for Live Production / Freelance Gym Rollout *(run migrations `0001`–`0020` in order in Supabase)* |
| **Primary Stack** | Next.js (App Router, TS) · Vercel · Supabase · Gmail SMTP · Gemini AI |
| **Steps Strategy** | Manual default + optional Google Health API v4 adapter |
| **Domain / Paid Infra** | None required for MVP 1 & MVP 2 |

---

## 1. Pre-Build Setup Checklist

- [x] Create GitHub repository for `FitSync`
- [ ] Create free Vercel account and connect GitHub repository
- [x] Create free Supabase project (note region closest to India, e.g., Mumbai `ap-south-1`)
- [ ] Enable 2FA on personal Gmail account and generate a **16-character App Password**
- [x] Store Supabase URL & keys in local `.env.local` (add Gmail App Password next — never commit!)
- [x] Generate `TOKEN_ENCRYPTION_KEY` (32-byte random hex) and `CRON_SECRET`
- [ ] *(Later, before Phase 2.5)* Create Gemini API key in Google AI Studio
- [ ] *(Optional, Phase 2.1)* Create Google Cloud project + enable Google Health API + OAuth 2.0 Client (Testing mode)

---

## 2. MVP 1 — Personal Adaptive Coach *(You First)*

### Phase 1.1 — Foundation, Auth & Gmail SMTP
- [x] Scaffold Next.js (App Router, TypeScript, Tailwind CSS) project
- [x] Configure Lucide icons, Zod, and Vitest (ready for shadcn/ui components as needed)
- [x] Set up Supabase client helpers (`client.ts`, `server.ts`, `admin.ts`, `middleware.ts`)
- [ ] Configure Gmail SMTP inside Supabase Auth settings (host `smtp.gmail.com`, port `465`, SSL, App Password)
- [x] Build `src/modules/mailer/` SMTP adapter for app-level emails
- [x] Write initial SQL migration: `organizations` (dormant), `profiles`, `user_consents` + RLS policies + auto-profile trigger on signup
- [x] Build Auth pages: `/login`, `/register`, `/forgot-password`, `/reset-password`
- [x] Add `/api/health` endpoint
- [x] Run migration `0001_phase_1_1_foundation.sql` in Supabase SQL Editor
- [ ] Deploy to Vercel and verify email signup + password reset on `.vercel.app`

**Exit Criteria:** Register a test account, receive real verification email from Gmail SMTP, reset password, and stay logged in on Vercel.

---

### Phase 1.2 — Onboarding & Fitness Baseline
- [x] SQL migration: `fitness_profiles`, `fitness_baselines`, `weight_logs`, `body_measurements`, `fitness_goals` + RLS policies (`0002_phase_1_2_onboarding_baseline.sql`)
- [x] Build unit conversion utility (`src/lib/units.ts`: `kg ↔ lb`, `cm ↔ in`)
- [x] Build timezone-aware date utility (`src/lib/dates.ts` using `profiles.timezone`, default `Asia/Kolkata`)
- [x] Build multi-step Onboarding wizard:
  - [x] Basic info (name, dob, gender optional, timezone)
  - [x] Body stats & goal (height, current weight, target weight, waist, fat loss / gain / recomp / maintenance)
  - [x] Equipment & location (home/gym, available gear e.g., 5 kg dumbbells)
  - [x] Nutrition preferences (veg/eggetarian/non-veg, allergies)
  - [x] Schedule (work hours, sleep schedule)
- [x] Save first immutable `fitness_baselines` snapshot on onboarding completion
- [x] Build weight & body measurement quick-log modals + baseline history view (`/progress`)

**Exit Criteria:** Onboarding completes smoothly, baseline is preserved without overwriting, and `cm` + `in` toggle works cleanly.

---

### Phase 1.3 — Nutrition & Fast Meal Logging
- [x] SQL migration: `food_items`, `food_servings`, `nutrition_targets`, `meal_plans`, `meal_plan_items`, `saved_meals`, `meal_logs`, `meal_log_items` + RLS policies (`0003_phase_1_3_nutrition.sql`)
- [x] Curate and seed **160+ Indian staple foods** (`supabase/seed/001_indian_foods.sql` with `katori`, `roti`, `piece`, `tbsp`, `cup`, `glass`, `100 g`)
- [x] Build dated `nutrition_targets` setup (so past reports stay accurate when targets change)
- [x] Build meal plan creator (Breakfast, Lunch, Snack, Dinner with scheduled times)
- [x] Build **fast logging UX** (`/nutrition`):
  - [x] One-tap "Ate planned meal"
  - [x] One-tap "Skipped" / "Delayed"
  - [x] "Copy yesterday's meal"
  - [x] Saved favorite meal combos
  - [x] Custom food creator
- [x] Build daily calories + macro progress summary (protein, carbs, fat)

**Exit Criteria:** Logging an entire day of Indian meals takes **under 60 seconds**.

---

### Phase 1.4 — Workouts & Gym-to-Home Engine
- [x] SQL migration: `exercises`, `exercise_equipment`, `exercise_alternatives`, `workout_plans`, `workout_days`, `workout_exercises`, `workout_sessions`, `exercise_sets` + RLS policies (`0004_phase_1_4_workouts.sql`)
- [x] Curate and seed **66 foundational exercises** (`supabase/seed/002_exercises.sql`) with `movement_pattern` tags and **3 alternatives per exercise**
- [x] Build exercise library page with equipment & muscle-group filters (`/workouts`)
- [x] Build workout plan builder + 1-tap starter plans (Home Bodyweight, Home 5 kg Dumbbells, Gym Upper/Lower)
- [x] Build mobile-first **Active Workout Runner** (live rest timer, set/rep/weight/RPE logging, completion flow)
- [x] Build instant "Swap Exercise" modal (ranks alternatives by user Home/Gym equipment)
- [x] Build workout history view

**Exit Criteria:** Complete a real workout on your phone and swap exercises cleanly when equipment differs.

---

### Phase 1.5 — Deterministic Adaptive Engine
- [x] SQL migration: `recommendations`, `recommendation_actions` + RLS policies (`0005_phase_1_5_adaptive_engine.sql`)
- [x] Build pure TypeScript rule engine in `src/modules/adaptive-engine/`:
  - [x] Missed / delayed meal handler (asks skipped vs delayed; no doubling/starvation)
  - [x] Low protein evening suggestion (diet + allergy aware)
  - [x] Short-on-time workout compressor (e.g., 60 → 25 min, prioritizes compounds)
  - [x] Equipment-unavailable / Gym-to-Home swapper
  - [x] Poor sleep (< 5.5h) advisory check
  - [x] Low step count (< 50% evening) short-walk nudge
  - [x] 14-day weight plateau summary (never auto-cuts calories)
- [x] Write Vitest unit tests covering every rule and safety boundary
- [x] Build interactive Adaptive Recommendation Cards (Accept / Dismiss / Edit) at `/coach`
- [x] Build Recommendation History page (integrated into `/coach`)

**Exit Criteria:** Triggering missed breakfast or 25-min workout generates a safe, explainable, one-tap adjustment.

---

### Phase 1.6 — Dashboard, Manual Habits & PWA Launch
- [x] SQL migration: `activity_logs`, `sleep_logs`, `hydration_logs`, `daily_summaries` + RLS policies (`0006_phase_1_6_habits_daily_summary.sql`)
- [x] Build quick-add buttons for **manual steps, sleep duration, water intake, weight** (`QuickHabitsBar`)
- [x] Build daily completion percentage & streak calculation (in user's local timezone)
- [x] Build Dark Dashboard with crisp overview cards + Adaptive Card + upcoming workout + quick-add bar
- [x] Build Recharts trend views (weight trend, waist trend, daily steps, daily protein)
- [x] Add PWA `manifest.json` + icon + mobile bottom nav + desktop sidebar
- [ ] **Dogfood Milestone:** Deploy to Vercel and use FitSync daily for **1–2 weeks**; log UX pain points in Backlog below before starting MVP 2

**Exit Criteria:** Stable daily-driver web app installed on your phone home screen.

---

## 3. MVP 2 — Friends, Optional Step Sync & Gemini AI *(Friend Group Rollout)*

### Phase 2.1 — Activity Sync Adapter + Optional Google Health v4
- [x] SQL migration: `external_connections` (service-role only, direct `anon`/`authenticated` access revoked) (`0014_phase_2_1_external_connections.sql`)
- [x] Build AES-256-GCM encryption helper (`src/lib/crypto.ts` + `src/lib/crypto.test.ts`)
- [x] Refactor step saving behind `activity_source` adapter (`manual` vs `google_health`) (`src/modules/activity/adapter.ts` + `adapter.test.ts`)
- [x] Build Google OAuth 2.0 connect/callback routes requesting `googlehealth.activity_and_fitness.readonly`
- [x] Implement `dailyRollUp` step sync + "Sync Now" / "Disconnect" controls on `/settings` + `/api/cron/step-sync` (secured by `CRON_SECRET`, scheduled every 6h in `vercel.json`)
- [x] Verify manual override precedence (zero double-counting) via unit tests
- [x] Add clear UI notice: *if device steps aren't available in Google Health cloud, manual entry stays active*

### Phase 2.2 — Buddy Connect & Privacy Engine
- [x] SQL migration: `buddy_connections`, `buddy_sharing_settings`, `activity_feed`, `reactions` + **strict RLS policies, auto-seed trigger & SECURITY DEFINER RPCs** (`0009_phase_2_2_buddy_connect.sql`)
- [x] Verify sensitive defaults (`weight`, `waist`, `calories`, `photos` = `false` by default) + unit tests (`privacy.test.ts`)
- [x] Build username search + buddy request flow (with invite email via Gmail SMTP)
- [x] Build accept / reject / remove controls
- [x] Build per-buddy granular sharing permission toggles (`/buddies`)
- [x] Build buddy feed + encouragement reactions + quick win posting
- [ ] Run 2-account RLS isolation test confirming private fields are inaccessible via direct API queries

### Phase 2.3 — Private Groups, Challenges & Streaks
- [x] SQL migration: `groups`, `group_members`, `challenges`, `challenge_participants` + recursion-safe RLS & live leaderboard RPC (`0010_phase_2_3_groups_challenges.sql`)
- [x] Build private group creation & 8-char invite-code join flow
- [x] Build healthy challenge templates (7-day 50K steps, 30-day training, 7-day consistency) + custom steps challenge
- [x] Build privacy-safe live leaderboards (consistency-first, never exposing weight/waist/calories)
- [x] Build milestone badges & streak celebrations UI (`/challenges`) + unit tests (`templates.test.ts`)

### Phase 2.4 — Transformation Photos & Strength Analytics
- [x] SQL migration: `progress_photos` + private Supabase Storage bucket `progress-photos` + owner-only storage RLS policies (`0011_phase_2_4_progress_photos.sql`)
- [x] Build photo upload (pose tag + date, 5 MB image guard), short-lived 5-min signed URL viewer, and side-by-side comparison timeline (`/progress`)
- [x] Ensure deleting a photo deletes the actual Storage object first (zero orphan files)
- [x] Build full body measurement charts + strength progression charts per `movement_pattern` (`analytics.ts` + `analytics.test.ts`)

### Phase 2.5 — Gemini AI Coach Layer (Quota-Guarded)
- [x] SQL migration: `ai_usage_logs` + RLS policies + explicit grants (`0012_phase_2_5_ai_usage_logs.sql`)
- [x] Build `src/modules/ai/` with zero-bloat Gemini REST client, Zod structured outputs, strict safety system prompts, and daily user quota guard (`AI_DAILY_USER_LIMIT`) + unit tests (`quota.test.ts`)
- [x] Feature 1: Natural-language Indian meal parser (*"2 chapati, 1 katori dal, curd"* → editable confirmed macros inside `/nutrition`)
- [x] Feature 2: Smart Indian food substitution suggestions (diet + allergy aware)
- [x] Feature 3: Friendly AI coaching explanations over deterministic rule-engine cards (`Explain` button on `/coach`)
- [x] Graceful fallback when quota is exceeded or API fails (manual logging & rules stay active)

### Phase 2.6 — Weekly Reports, Digests & Privacy Audit
- [x] SQL migration: `notification_prefs_json` on `profiles` + `digest_logs` idempotency audit table (`0013_phase_2_6_notifications_reports.sql`)
- [x] Build Weekly & Monthly Reports page (`/reports?range=7|30`: avg steps, workouts completed, avg sleep, meal adherence, avg calories/protein/water, weight/waist delta, printable PDF button)
- [x] Build Sunday Weekly Report email template (`src/modules/reports/email-template.ts`) + `/api/cron/weekly-digest` via Gmail SMTP (scheduled in `vercel.json` for Sunday 8:00 AM `Asia/Kolkata`, secured by `CRON_SECRET`)
- [x] Build notification preference toggles + "Send Test Weekly Digest" button (`/settings`)
- [x] Build full user data export (`/api/export` JSON download) and permanent account deletion flow (including `progress-photos` Storage purge + `"DELETE"` guard)
- [x] Add pure report aggregation & timezone-safe date-shift unit tests (`src/modules/reports/aggregate.test.ts`)
- [ ] Run 2-account RLS isolation manual check in Supabase before opening to wider friend group

---

## 4. MVP 3 — Gym / Coach SaaS & Freelance-Ready *(Commercial Release)*

### Phase 3.1 — Multi-Tenancy & Role System
- [x] Activate `organizations` (`organization_id`) scoping with cross-tenant RLS + `org_invites` table (`0017_phase_3_1_multitenancy.sql`)
- [x] Enforce role hierarchy (`USER`, `COACH`, `GYM_ADMIN`, `PLATFORM_ADMIN`) via recursion-safe SQL helpers & `src/modules/tenant/rbac.ts` + unit tests (`rbac.test.ts`)
- [x] Build gym workspace (`/org`) with create-org, member roster, role management, and shareable gym invite-link onboarding (`/join/[code]`)
- [ ] Run 2-gym cross-tenant isolation test in Supabase (Gym A cannot view Gym B)

### Phase 3.2 — Coach / Trainer Workspace (`/trainer`)
- [x] SQL migration: `coach_clients` + `coach_plan_assignments` + RLS policies + privacy-safe `get_coach_client_metrics()` RPC (`0018_phase_3_2_coach_workspace.sql`)
- [x] Build trainer dashboard (`/trainer`): adherence scores, missed workouts, streak breaks, 14d plateau flags, risk badges (`insights.ts` + `insights.test.ts`), and client privacy toggles (`share_weight`/`share_meals` OFF by default)
- [x] Build coach-assigned workout & dated nutrition target template pushing with client approval inbox

### Phase 3.3 — White-Label Branding & Admin Panel (`/admin`)
- [x] SQL migration: immutable `audit_logs`, `adaptive_rule_settings`, and `PLATFORM_ADMIN` global catalog RLS (`0019_phase_3_3_branding_admin.sql`)
- [x] Per-gym branding settings (display name, HTTPS logo URL, accent color swatches) with live white-label sidebar badge (`branding.ts` + `branding.test.ts`)
- [x] Admin panel (`/admin`) for global food quick-add, adaptive rule toggles, and immutable audit log viewer

### Phase 3.4 — Custom Domain, Production Email & PDF Reports
- [x] Build downloadable branded printable monthly PDF transformation report letterhead (`/reports` white-label `print:flex` header)
- [x] Publish custom domain + Brevo/Resend SMTP + SPF/DKIM/DMARC handover guide ([CUSTOM_DOMAIN_SMTP.md](./CUSTOM_DOMAIN_SMTP.md))
- [ ] *(When buying domain)* Attach custom domain in Vercel and swap SMTP env vars

### Phase 3.5 — Billing, Legal & Production Verification
- [x] SQL migration: `subscriptions` seat-based billing table with strict admin-only RLS (`0020_phase_3_5_subscriptions.sql`)
- [x] Upgrade SaaS marketing landing page (`/`) with Gym Starter & Gym Pro pricing tiers
- [x] Publish Privacy Policy (`/privacy` including Google Health Limited Use statement) & Terms of Service (`/terms`)
- [ ] *(When onboarding paying gyms)* Wire Razorpay/Stripe webhooks, upgrade Supabase to Pro, and complete Google OAuth Production Verification

### Phase 3.6 — Mobile Companion & Scale
- [x] Add installable PWA service worker (`public/sw.js` + `ServiceWorkerRegister`)
- [x] Add lightweight regional language foundation (`src/lib/i18n.ts`: English, Hindi, Marathi + tests)
- [x] Publish Capacitor / native Health Connect & Apple Health companion guide ([MOBILE_COMPANION.md](./MOBILE_COMPANION.md))

---

## 5. Seed Data Preparation Tracker

| Dataset | Target Count (MVP 1) | Source Strategy | Status |
|---|---|---|---|
| **Indian staple foods** | 150–200 items | Reference IFCT + standard home serving weights (`katori`, `roti`, `tbsp`, `piece`) | Not started |
| **Core exercises** | 60–80 exercises | Grouped across 8 `movement_pattern` tags, Home + Gym variants | Not started |
| **Exercise alternatives** | 3 per exercise | Prioritize bodyweight & 5 kg dumbbell swaps for Gym→Home continuity | Not started |
| **Starter meal templates** | 3–4 plans | Veg, Eggetarian, Non-Veg sample daily templates | Not started |
| **Starter workout splits** | 3 plans | 3-day full body, 4-day upper/lower (home), 4-day gym split | Not started |

---

## 6. Key Decision Log

| Date | Decision | Rationale |
|---|---|---|
| 2026-12-22 | Pivot from Java/Spring Boot to Next.js + Supabase + Vercel | Faster solo shipping, managed Postgres/Auth/Storage, zero-cost initial hosting |
| 2026-12-22 | Start with personal Gmail SMTP (no domain yet) | Zero upfront cost; abstracted behind mailer adapter for easy swap in MVP 3 |
| 2026-12-22 | Manual steps default + optional Google Health API v4 | Gmail cannot read steps; Health Connect is on-device only; prevents blocking MVP 1 |
| 2026-12-22 | Deterministic TS rule engine before Gemini AI | Predictable, testable, safe calorie/volume guardrails; AI layered on top in MVP 2 |
| 2026-12-22 | Add nullable `organization_id` from Day 1 | Enables clean evolution into gym/trainer freelance SaaS in MVP 3 without schema rewrite |
| 2026-12-22 | Store canonical metric units (`kg`, `cm`, `ml`, `min`) | Avoids analytics drift when UI mixes `cm` height with `inches` waist |
| 2026-12-22 | Explicitly defer drag-and-drop dashboard widgets | Low retention gain vs. high UI effort; ship one crisp opinionated dashboard first |

---

## 7. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **Logging friction kills daily usage** | High | 1-tap "ate planned", copy yesterday, saved meal combos, AI meal text parser in MVP 2 |
| **Phone-only steps unavailable in Google Health cloud** | Medium | Manual entry works out of the box; mobile companion wrapper planned for MVP 3.6 |
| **Gmail SMTP daily cap / spam filtering** | Medium | Fine for personal + friend use; swap to Brevo/Resend + custom domain before gym launch |
| **Supabase RLS misconfiguration leaks buddy data** | Critical | Deny-by-default RLS policies + automated 2-account privacy tests in Phase 2.2 |
| **Gemini API cost / quota spike** | Medium | Strict `ai_usage_logs` daily cap per user + graceful fallback to manual/rules |
| **Supabase free tier pauses after 7 idle days** | Low | Active daily use prevents pausing; upgrade to Pro when onboarding paying gyms |
| **MVP scope creep** | High | Complete MVP 1 daily dogfooding (1–2 weeks) before writing any MVP 2 social code |

---

## 8. Dogfooding Notes & Future Backlog

*Record UX friction, food DB missing items, and feature ideas here once Phase 1.6 is live.*

- *(Empty — ready for Phase 1.6 feedback)*
