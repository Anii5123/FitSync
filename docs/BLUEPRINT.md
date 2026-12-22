# FitSync — Master Project Blueprint (v3.0)

> **Tagline:** YOUR FITNESS. YOUR PEOPLE. YOUR PROGRESS.
>
> **Vision:** A smart, adaptive personal fitness coach that handles real-life disruptions (missed meals, short workouts, home vs. gym equipment), tracks full body transformation, enables private-by-default friend accountability, and stays architected to evolve into a gym/trainer SaaS later.
>
> **Document Status:** Finalized Development Specification · **Date:** December 22, 2026

---

## 1. Executive Summary & Product Strategy

FitSync is designed around a three-stage growth trajectory:

1. **Stage 1 (MVP 1 — Personal Use):** Daily personal adaptive coach for nutrition, workouts, habits, and body tracking.
2. **Stage 2 (MVP 2 — Friends & Accountability):** Private friend circles, challenges, transformation photos, optional Google Health step sync, and quota-guarded Gemini AI upgrades.
3. **Stage 3 (MVP 3 — Gym / Coach SaaS):** Freelance-ready, multi-tenant, white-labeled platform for local gyms and personal trainers.

### What Differentiates FitSync
- **Real-life adaptation:** Handles missed/delayed meals, compressed workouts (e.g., 60 min → 25 min), poor sleep, low steps, and gym-to-home equipment swaps without forcing users to redesign their day.
- **Safety-first coaching:** Never encourages compensatory starvation, doubling meals, extreme deficits, or medical diagnoses. All plan adjustments are explainable and require user approval.
- **Practical Indian nutrition:** Built around everyday Indian foods and serving units (`katori`, `roti`, `piece`, `tbsp`, `cup`).
- **Private-by-default social tracking:** Weight, waist, food logs, calories, and progress photos remain private unless explicitly shared per buddy—enforced server-side via PostgreSQL Row Level Security (RLS).

---

## 2. Finalized Technology Stack (Zero-Cost Lean Start)

| Layer | Technology | Role & Rationale |
|---|---|---|
| **Web App & API** | **Next.js (App Router, TypeScript)** on **Vercel** | Responsive web app + installable PWA, Server Actions/Route Handlers, Cron jobs. Runs on free `.vercel.app` URL (no custom domain needed initially). |
| **UI, Charts & Validation** | **Tailwind CSS + shadcn/ui + Recharts + Zod** | Dark modern dashboard, mobile-first logging UX, type-safe validation on client and server. |
| **Database, Auth & Storage** | **Supabase** (Postgres + Auth + Storage + RLS) | Managed relational database, JWT auth, private `progress-photos` bucket with short-lived signed URLs, strict Row Level Security on every table. |
| **Email (SMTP)** | **Personal Gmail SMTP** (2FA + 16-char App Password) | Wired into Supabase Auth and app mailer behind an adapter. Supports ~500 emails/day—sufficient for personal + friend use. Swaps to Brevo/Resend in MVP 3 via env vars only. |
| **AI Engine** | **Gemini API (`@google/genai`)** | Structured JSON outputs for natural-language Indian meal parsing, smart food swaps, and friendly explanations over deterministic rule outputs. Protected by daily per-user quotas. |
| **Steps Tracking** | **Manual Entry (default) + Google Health API v4 (optional)** | Clean `activity_source` adapter. Pulls cloud-synced steps where available; falls back seamlessly to manual logging with zero blockers. |
| **Testing** | **Vitest** (+ SQL/RLS verification scripts) | Unit tests for the pure TypeScript adaptive rule engine and cross-user privacy tests. |

### Key Platform Realities to Keep in Mind
- **Gmail cannot read step counts:** Gmail handles email only. Cloud step sync uses **Google OAuth 2.0 + Google Health API v4** (`health.googleapis.com/v4/`), which replaced the legacy Fitbit Web API while Google Fit REST API closed new sign-ups (May 2024) and sunsets at the end of 2026.
- **Health Connect is on-device only:** Android Health Connect has no public cloud REST API for websites. Phone-only users whose steps are not synced to Google Health cloud simply use manual step logging until an optional mobile companion app is added in MVP 3.
- **Google OAuth Testing Mode:** Up to **100 test users** without verification—plenty for MVP 1 & MVP 2. Full production OAuth verification happens only if launching publicly past 100 users.
- **Supabase Free Tier:** Free projects pause after 7 days of inactivity (won't affect daily use; upgrade to Pro for paying gyms to get automated daily backups and zero pausing).
- **Future-ready adapters:** SMTP mailer, activity sync, and nullable `organization_id` columns keep MVP 3 migrations lightweight.

---

## 3. System Architecture

```text
┌────────────────────────────────────────────────────────────────┐
│                  Next.js App Router on Vercel                  │
│  ┌─────────────┐  ┌──────────────────┐  ┌───────────────────┐  │
│  │ Dark UI +   │  │ Server Actions & │  │ Vercel Cron Jobs  │  │
│  │ Mobile PWA  │  │ API Route        │  │ • step-sync       │  │
│  │             │  │ Handlers         │  │ • daily-rollups   │  │
│  └──────┬──────┘  └────────┬─────────┘  │ • weekly-digest   │  │
│         │                  │            └─────────┬─────────┘  │
│         │        ┌─────────┴──────────────────────┴─┐          │
│         │        │   Core Modules (TS Services)     │          │
│         │        │   • Adaptive Rule Engine         │          │
│         │        │   • Nutrition & Workouts         │          │
│         │        │   • Buddies & Challenges         │          │
│         │        │   • Activity Sync Adapter        │          │
│         │        │   • Gemini AI (quota-guarded)    │          │
│         │        │   • SMTP Mailer Adapter          │          │
│         │        └────────────────┬─────────────────┘          │
└─────────┼─────────────────────────┼────────────────────────────┘
          │                         │
          ▼                         ▼
┌────────────────────────────────────────────────────────────────┐
│                           Supabase                             │
│  • PostgreSQL + strict Row Level Security (RLS)                │
│  • Auth (email/password + optional Google Sign-In)             │
│  • Storage: private `progress-photos` (signed URLs)            │
│  • Nullable `organization_id` ready for MVP 3 gyms             │
└────────────────────────────────────────────────────────────────┘
          │                         │
          ▼                         ▼
     Gmail SMTP                 Gemini API
  (App Password)       (+ optional Google Health API v4)
```

### Multi-Tenant SaaS Readiness
Every core entity supports a nullable `organization_id`:
- In **MVP 1 & 2**, personal users have `organization_id = null`.
- In **MVP 3**, gym clients belong to their gym's `organization_id`, activating coach workspaces, custom branding, and cross-tenant RLS isolation without altering the core schema.

---

## 4. Database Schema Blueprint

**Global Conventions:**
- Primary keys: `uuid` (`gen_random_uuid()`)
- Timestamps: `timestamptz` stored in UTC
- Units: Canonical metric in DB (`kg`, `cm`, `ml`, `minutes`); converted to `lb`/`in` strictly in UI
- Local day logic: Evaluated using `profiles.timezone` (default `Asia/Kolkata`) so late-night logs never break streaks or daily summaries
- Security: **RLS enabled on every table**; no table exposed without explicit policies

### A. Identity, Profile & Multi-Tenancy
| Table | Purpose & Key Columns |
|---|---|
| `organizations` | Dormant in MVP 1–2; active in MVP 3. `id`, `name`, `slug`, `logo_url`, `theme_json`, `status`, `created_at` |
| `profiles` | Extends `auth.users`. `id`, `username` (unique), `full_name`, `dob`, `gender`, `timezone`, `unit_prefs_json`, `role` (`USER\|COACH\|GYM_ADMIN\|PLATFORM_ADMIN`), `organization_id` |
| `user_consents` | Legal/privacy consent log. `id`, `user_id`, `consent_type`, `granted_at`, `revoked_at` |
| `fitness_profiles` | Current preferences & context. `user_id`, `height_cm`, `goal_type`, `activity_level`, `experience`, `workout_location`, `equipment_json`, `diet_type`, `allergies_json`, `work_hours_json`, `sleep_schedule_json` |
| `fitness_baselines` | Append-only snapshots (never overwritten). `id`, `user_id`, `label`, `start_date`, `starting_weight_kg`, `starting_waist_cm`, `target_weight_kg`, `daily_steps_target`, `workouts_per_week`, `notes` |

### B. Body Transformation & Goals
| Table | Purpose & Key Columns |
|---|---|
| `weight_logs` | `id`, `user_id`, `weight_kg`, `recorded_at`, `note` |
| `body_measurements` | `id`, `user_id`, `measurement_type` (`waist\|chest\|hips\|biceps\|forearms\|thighs\|neck`), `value_cm`, `measured_at` |
| `fitness_goals` | `id`, `user_id`, `goal_type`, `target_value`, `unit`, `deadline`, `status` |
| `progress_photos` | `id`, `user_id`, `storage_path`, `pose_tag`, `captured_at`, `is_private` (default `true`) |

### C. Nutrition
| Table | Purpose & Key Columns |
|---|---|
| `food_items` | Global seeds (`owner_id = null`) + user/gym custom foods. `id`, `owner_id`, `organization_id`, `name`, `category`, `diet_type`, `calories_per_100g`, `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, `is_indian_staple` |
| `food_servings` | Practical Indian portions. `id`, `food_id`, `serving_name` (`katori\|roti\|tbsp\|piece\|cup\|g`), `grams` |
| `nutrition_targets` | Dated/versioned so historical reports never shift. `id`, `user_id`, `effective_from`, `effective_to`, `calories`, `protein_g`, `carbs_g`, `fat_g` |
| `meal_plans` & `meal_plan_items` | Planned daily slots (`breakfast\|lunch\|snack\|dinner`, `scheduled_time`, `food_id`, `serving_id`, `qty`) |
| `saved_meals` | Fast 1-tap combo logging. `id`, `user_id`, `name`, `items_json` |
| `meal_logs` & `meal_log_items` | `user_id`, `local_date`, `meal_type`, `status` (`planned\|completed\|skipped\|delayed\|adjusted`), `source` (`manual\|plan\|ai_parsed`), logged items |

### D. Workouts
| Table | Purpose & Key Columns |
|---|---|
| `exercises` | `id`, `owner_id`, `organization_id`, `name`, `muscle_group`, `movement_pattern` (`h_push\|v_push\|h_pull\|v_pull\|squat\|hinge\|core\|carry`), `difficulty`, `instructions`, `is_compound` |
| `exercise_equipment` | `exercise_id`, `equipment_type` (`bodyweight\|dumbbells\|barbell\|machine\|cable\|band\|backpack`) |
| `exercise_alternatives` | `exercise_id`, `alternative_exercise_id`, `rank` (3 curated swaps per exercise) |
| `workout_plans`, `workout_days`, `workout_exercises` | Plan structure, day split, sequence, target sets/reps/rest |
| `workout_sessions` | `id`, `user_id`, `workout_day_id`, `local_date`, `started_at`, `completed_at`, `planned_minutes`, `actual_minutes`, `was_adapted`, `adaptation_reason` |
| `exercise_sets` | `id`, `session_id`, `exercise_id`, `set_number`, `reps`, `weight_kg`, `rpe`, `completed_at` |

### E. Activity, Habits & Optional Step Sync
| Table | Purpose & Key Columns |
|---|---|
| `activity_logs` | Unique `(user_id, local_date)`. `steps`, `distance_m`, `active_minutes`, `source` (`manual\|google_health`), `is_manual_override`, `synced_at` |
| `sleep_logs` | Unique `(user_id, sleep_date)`. `sleep_minutes`, `quality_rating` |
| `hydration_logs` | `id`, `user_id`, `local_date`, `water_ml`, `recorded_at` |
| `daily_summaries` | Unique `(user_id, local_date)`. Cached rollup: `completion_pct`, `calories_in`, `protein_in`, `steps`, `workout_done`, `sleep_minutes`, `water_ml` |
| `external_connections` | Server-only via service role. `id`, `user_id`, `provider` (`google_health`), `encrypted_refresh_token`, `scopes`, `status`, `last_synced_at` |

### F. Adaptive Engine & AI Quotas
| Table | Purpose & Key Columns |
|---|---|
| `recommendations` | `id`, `user_id`, `local_date`, `rule_code`, `trigger_summary`, `explanation`, `proposed_action_json`, `status` (`pending\|accepted\|dismissed`), `origin` (`rule\|ai_explained`), `created_at` |
| `recommendation_actions` | Audit trail of user decisions. `id`, `recommendation_id`, `user_id`, `action_taken`, `applied_diff_json`, `created_at` |
| `ai_usage_logs` | Quota guard. `id`, `user_id`, `local_date`, `endpoint`, `tokens_used`, `created_at` |

### G. Buddy Connect, Groups & Challenges (MVP 2)
| Table | Purpose & Key Columns |
|---|---|
| `buddy_connections` | `id`, `requester_id`, `receiver_id`, `status` (`pending\|accepted\|blocked`) |
| `buddy_sharing_settings` | `user_id`, `buddy_id`, `data_type` (`steps\|workout_streak\|workouts_done\|challenges\|weight\|waist\|calories\|photos`), `is_enabled` (sensitive types default `false`) |
| `groups` & `group_members` | Private accountability circles |
| `challenges`, `challenge_participants`, `challenge_progress` | 7-day walking, 30-day workout, weekly consistency challenges |
| `activity_feed` & `reactions` | Shared milestones and encouragement |

### H. Commercial SaaS & Admin (MVP 3)
| Table | Purpose & Key Columns |
|---|---|
| `coach_clients` | `organization_id`, `coach_id`, `client_id`, `status`, `assigned_at` |
| `subscriptions` | `organization_id`, `plan_tier`, `status`, `seat_limit`, `provider_ref`, `current_period_end` |
| `audit_logs` | `id`, `actor_id`, `organization_id`, `action`, `target_table`, `target_id`, `meta_json`, `created_at` |

---

## 5. Adaptive Rule Engine & Safety Guardrails

Rules are implemented as **pure, unit-tested TypeScript modules** in `src/modules/adaptive-engine/`. Every recommendation returns:
`{ ruleCode, triggerSummary, explanation, proposedAction, requiresApproval: true }`

| Condition | Recommended Adjustment | Safety Guardrail |
|---|---|---|
| **Missed breakfast / delayed meal** | Ask: *skipped or delayed?* Keep normal lunch & dinner; add or shift a protein-rich snack | Never double next meal or push compensatory starvation |
| **Low protein intake** | Suggest 2–3 diet-matched Indian protein options (paneer, dal+curd, eggs, soya, chicken) | Respects veg/egg/non-veg preference & allergies |
| **Short workout time (60 → 25 min)** | Keep compound lifts, trim accessories, adjust rest, log `was_adapted = true` | Preserves recovery; never stacks extra volume next day |
| **Gym → Home / missing equipment** | Swap via `movement_pattern` + `exercise_alternatives` filtered to available gear | Tracks strength progression per pattern cleanly |
| **Poor sleep (< 5.5 hours)** | Suggest lowering RPE or trimming 1 set / mobility walk | Advisory only; user always approves |
| **Low steps (< 50% by evening)** | Suggest a realistic 15–20 min walk | No punitive "step debt" carryovers |
| **Weight plateau (14+ days)** | Surface trend summary (calories, protein, steps, sleep, adherence) | Never automatically lowers calorie targets |

**Role of Gemini AI (MVP 2):** Natural-language meal parsing, smart food substitutions, and conversational explanations on top of rule outputs. **Gemini never overrides deterministic calorie floors or safety rules.**

---

## 6. Development Roadmap: 3 MVPs × 6 Phases

### MVP 1 — Personal Adaptive Coach *(Solo Daily Use)*
**Goal:** Ship a fast, polished personal fitness app on Vercel + Supabase and use it daily yourself.

| Phase | Name | Key Deliverables | Exit Criteria |
|---|---|---|---|
| **1.1** | Foundation, Auth & Gmail SMTP | Next.js + TS + Tailwind + shadcn/ui repo, Vercel deploy, Supabase project, Gmail SMTP (App Password) wired into Supabase Auth, signup/login/logout/verify/reset, `organizations` + `profiles` + `user_consents` migrations & RLS | Sign up, receive real verification email, reset password, stay signed in on `.vercel.app` |
| **1.2** | Onboarding & Fitness Baseline | Multi-step wizard (measurements, goal, equipment, diet, allergies, work/sleep schedule, `timezone`), append-only `fitness_baselines`, `weight_logs`, `body_measurements`, `kg/cm ↔ lb/in` UI toggle | Baseline snapshot persists cleanly with canonical metric storage |
| **1.3** | Nutrition & Fast Meal Logging | Seed 150–200 Indian foods (`katori`/`roti`/`piece`/`tbsp`), dated `nutrition_targets`, meal plans, **1-tap fast logging** (ate planned, skipped, copy yesterday, saved combos), custom food creator | Full day of Indian meals logs in under 60 seconds |
| **1.4** | Workouts & Gym-to-Home Engine | Seed 60–80 exercises with `movement_pattern` + 3 alternatives each, plan builder, active workout runner with rest timer, set/rep/weight/RPE logging, Home/Gym/equipment swapper | Complete a full workout on mobile and swap any exercise by gear |
| **1.5** | Deterministic Adaptive Engine | Pure TS rule engine + Vitest unit tests, `recommendations` & `recommendation_actions`, interactive Adaptive Cards on dashboard, accept/dismiss history | Missed meal or shortened workout generates a safe, explainable, 1-tap adjustment |
| **1.6** | Dashboard, Manual Habits & PWA | Dark dashboard (completion %, streak, macros, steps, water, sleep, weight, waist), **manual steps/sleep/hydration logs**, Recharts trend charts, PWA `manifest.json` + icons | Deployed and used daily by you for 1–2 weeks before inviting friends |

### MVP 2 — Friends, Optional Step Sync & Gemini AI *(Friend Group Rollout)*
**Goal:** Safe social accountability, progress photos, optional Google Health step sync, and quota-guarded AI assistance.

| Phase | Name | Key Deliverables | Exit Criteria |
|---|---|---|---|
| **2.1** | Activity Sync Adapter + Optional Google Health v4 | `activity_source` adapter (`manual` vs `google_health`), Google Cloud OAuth 2.0 (Testing mode, up to 100 users), AES-256-GCM encrypted token storage, `dailyRollUp` sync + "Sync Now" + graceful manual fallback banner | Cloud-synced accounts pull steps automatically; others log manually with zero double-counting |
| **2.2** | Buddy Connect & Privacy Engine | Username search, buddy invites via Gmail SMTP, accept/reject/remove, `buddy_sharing_settings` enforced strictly via **Postgres RLS & SQL views** (sensitive metrics locked private by default), activity feed + cheers | Verified with 2 accounts: private fields return empty/blocked even on direct API queries |
| **2.3** | Groups, Challenges & Streaks | Private groups, 7-day walking / 30-day workout / consistency challenges, healthy leaderboards, milestone badges & streaks | Complete a live 7-day challenge with 2–3 friends |
| **2.4** | Transformation Photos & Strength Analytics | Full body measurement charts, strength trends per `movement_pattern`, private Supabase Storage `progress-photos` bucket with short-lived signed URLs, photo comparison & hard-delete cleanup | Private photo timeline + reliable account storage cleanup |
| **2.5** | Gemini AI Coach Layer (Quota-Guarded) | `@google/genai` + Zod schemas + `ai_usage_logs` daily cap: natural-language Indian meal parser, smart meal swaps, friendly rule explanations, strict safety prompts | Messy Indian meal text parses to editable macros; quota limit degrades gracefully |
| **2.6** | Weekly Reports, Digests & Privacy Tests | Weekly/monthly reports view, Sunday Weekly Report email via Gmail SMTP (Vercel Cron), notification toggles, automated RLS test suite, JSON data export & delete account flow | Friend group runs FitSync for 4 weeks with automated weekly digests |

### MVP 3 — Gym / Coach SaaS & Freelance-Ready *(Commercial Release)*
**Goal:** License, freelance, or white-label FitSync for local gyms, coaches, and wellness groups.

| Phase | Name | Key Deliverables | Exit Criteria |
|---|---|---|---|
| **3.1** | Multi-Tenancy & Roles | Activate `organizations` (`tenant_id`), role hierarchy (`USER`, `COACH`, `GYM_ADMIN`, `PLATFORM_ADMIN`), gym invite links, cross-tenant RLS isolation tests | Two gyms share one deployment with zero cross-tenant data leaks |
| **3.2** | Coach / Trainer Workspace | Assigned client list (`coach_clients`), adherence & missed-workout alerts, plateau flags, coach-assigned templates (respecting client consent) | Coach manages 20+ clients and pushes a plan in under 2 minutes |
| **3.3** | White-Label Branding & Admin Panel | Per-gym logo/name/accent theme, food DB & exercise library CRUD, rule toggles, moderation, `audit_logs` viewer | Demo FitSync branded for a gym in under 5 minutes |
| **3.4** | Custom Domain, Prod Email & PDF Reports | Attach custom domain on Vercel, swap SMTP env vars to Brevo/Resend (SPF/DKIM/DMARC), downloadable branded monthly PDF reports | Clean inbox deliverability + polished client PDF exports |
| **3.5** | Billing, Legal & OAuth Verification | Landing page, Privacy Policy & Terms, Razorpay/Stripe subscriptions, upgrade to Supabase Pro (daily backups, no pausing), Google OAuth Production Verification | Paying gyms onboard self-serve with no 100-user cap |
| **3.6** | Mobile Companion & Scale | Optional Capacitor/Expo wrapper for native Android Health Connect / Apple Health step & sleep sync, Web Push notifications, regional languages (Hindi/Marathi/etc.) | Phone-only users sync steps seamlessly without cloud wearables |

---

## 7. UI Pages & Navigation

- **Public:** Login, Register, Forgot Password, Reset Password
- **Main App** *(Bottom navigation on mobile, Sidebar on desktop)*:
  1. **Dashboard** — Completion score, streak, calories/protein/steps/water/sleep/weight/waist, Adaptive Card, upcoming workout, quick-add (`+ Meal`, `+ Steps`, `+ Water`, `+ Weight`)
  2. **Nutrition** — Daily meal slots (1-tap confirm/skip/delay), food search, saved combos, AI meal input (MVP 2), meal plan editor
  3. **Workouts** — Active workout runner (timer + sets/reps/RPE), swap exercise modal, Home/Gym equipment toggle, plan builder, history
  4. **Progress** — Weight & waist trends, body measurements, baseline snapshots, private photo timeline (MVP 2), reports
  5. **Buddies** *(MVP 2)* — Friend list, activity feed, granular sharing toggles, private groups, challenges & leaderboards
  6. **Settings** — Profile, timezone & units, diet/equipment prefs, optional Google Health link, notifications, export/delete account
- **SaaS Routes (MVP 3):** `/coach`, `/admin`, `/platform`

---

## 8. Recommended Repository Structure

```text
fitsync/
├── docs/
│   ├── FitSync_Project_Blueprint.pdf
│   ├── BLUEPRINT.md
│   └── PLANNING.md
├── public/
│   ├── manifest.json
│   └── icons/
├── supabase/
│   ├── migrations/              # ordered SQL schema, RLS policies, views
│   └── seed/                    # indian_foods.sql, exercises.sql, alternatives.sql
├── src/
│   ├── app/
│   │   ├── (auth)/              # login, register, forgot-password, reset-password
│   │   ├── (app)/               # dashboard, nutrition, workouts, progress, buddies, settings
│   │   ├── (saas)/              # MVP 3: coach/, admin/, platform/
│   │   └── api/
│   │       ├── auth/google-health/
│   │       ├── cron/            # daily-rollups, step-sync, weekly-digest
│   │       ├── ai/              # parse-meal, explain-rec, swap-food
│   │       ├── export/
│   │       └── health/
│   ├── modules/
│   │   ├── adaptive-engine/     # pure TS rules + *.test.ts (Vitest)
│   │   ├── nutrition/
│   │   ├── workouts/
│   │   ├── activity/            # manual + google-health adapter
│   │   ├── buddies/
│   │   ├── challenges/
│   │   ├── ai/                  # Gemini client, prompts, Zod schemas, quota guard
│   │   └── mailer/              # SMTP adapter (Gmail now -> Brevo/Resend later)
│   ├── components/              # ui/, charts/, forms/, layout/
│   └── lib/                     # supabase/, crypto.ts, units.ts, dates.ts, env.ts
└── tests/                       # RLS privacy & integration tests
```

---

## 9. Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=          # server-only — never expose via NEXT_PUBLIC

# App & Security
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
CRON_SECRET=                        # secures /api/cron/* endpoints
TOKEN_ENCRYPTION_KEY=               # 32-byte hex for AES-256-GCM token encryption

# SMTP (Personal Gmail App Password now; swap to Brevo/Resend in MVP 3)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your.email@gmail.com
SMTP_PASS=your-16-char-app-password
SMTP_FROM="FitSync <your.email@gmail.com>"

# Gemini AI (MVP 2)
GEMINI_API_KEY=
AI_DAILY_USER_LIMIT=15

# Optional Google Health API v4 (MVP 2)
GOOGLE_HEALTH_CLIENT_ID=
GOOGLE_HEALTH_CLIENT_SECRET=
GOOGLE_HEALTH_REDIRECT_URI=
```

---

## 10. Security & Engineering Checklist
- **RLS everywhere:** Never disable Row Level Security in Supabase. Test every policy with two separate user accounts.
- **Keep secrets server-side:** Service role key, Gemini key, SMTP password, Google Health client secret, and encryption key stay strictly in server runtime env vars.
- **Separate auth vs. health OAuth:** Sign-in via Google is distinct from requesting the Google Health step-read scope. Request the health scope only when a user explicitly links step sync.
- **Prevent double-counted steps:** Store `source` and `is_manual_override` per `(user_id, local_date)`. Manual overrides take precedence when explicitly edited by the user.
- **Private photo lifecycle:** Signed URLs with short TTL; deleting a photo or account deletes both the DB row and the actual Supabase Storage object.
- **Auditability & user control:** Every recommendation and AI-parsed meal can be edited, accepted, or dismissed by the user.
