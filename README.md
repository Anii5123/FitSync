# FitSync

> **Your fitness. Your people. Your progress.**

An adaptive personal fitness coaching web platform built with **Next.js (App Router, TypeScript)**, **Supabase (Postgres + Auth + Storage + RLS)**, **Tailwind CSS**, **Gmail SMTP**, and **Gemini AI** (MVP 2).

## Documentation
- [`docs/TECHNICAL_DOCS.md`](./docs/TECHNICAL_DOCS.md) — **Engineering reference** (architecture, module map, migrations, env vars, security, deployment & gym handover)
- [`docs/TROUBLESHOOTING.md`](./docs/TROUBLESHOOTING.md) — **Incident runbook & lessons learned** (root causes + exact fixes)
- [`docs/CHANGELOG.md`](./docs/CHANGELOG.md) — Release history mapped to Git commits
- [`docs/FitSync_Project_Blueprint.pdf`](./docs/FitSync_Project_Blueprint.pdf) — Visual 6-page project blueprint (v3.0)
- [`docs/BLUEPRINT.md`](./docs/BLUEPRINT.md) — Markdown blueprint reference
- [`docs/PLANNING.md`](./docs/PLANNING.md) — 3 MVPs × 6 phases execution tracker

## Local Development (Phase 1.1)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Supabase keys and Gmail App Password:
   ```bash
   cp .env.example .env.local
   ```
3. Run the database migration in your Supabase SQL Editor:
   - `supabase/migrations/0001_phase_1_1_foundation.sql`
4. Configure Gmail SMTP in **Supabase Dashboard → Authentication → SMTP Settings**:
   - Host: `smtp.gmail.com` · Port: `465` · Username: your Gmail · Password: your 16-char App Password
5. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts
- `npm run dev` — Start local development server
- `npm run build` — Production build
- `npm run typecheck` — TypeScript strict type check
- `npm run test` — Run Vitest unit tests
