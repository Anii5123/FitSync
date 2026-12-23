# FitSync — Custom Domain, Production SMTP & SaaS Launch Checklist

Use this guide when moving from personal / friend-group use to paying gym clients (**MVP 3.4 & 3.5**).

## 1. Custom Domain (Vercel)
1. Buy a domain (e.g., `fitsync.in` or client's subdomain `app.clientgym.com`).
2. In **Vercel → Project `fitsync` → Settings → Domains**, add the domain.
3. Add the DNS records (`A` / `CNAME`) shown by Vercel at your registrar.
4. Update `NEXT_PUBLIC_APP_URL` in Vercel env vars to `https://app.clientgym.com` and **redeploy**.
5. Update **Supabase → Authentication → URL Configuration** Site URL & Redirect URLs to the new domain.

## 2. Production SMTP (Brevo / Resend)
No code changes required — `src/modules/mailer/index.ts` is fully env-driven:
1. Verify your sending domain with **SPF, DKIM, and DMARC** DNS records inside Brevo or Resend.
2. Swap these Vercel env vars from Gmail → Brevo/Resend:
   - `SMTP_HOST` (e.g. `smtp-relay.brevo.com` or `smtp.resend.com`)
   - `SMTP_PORT` (`587`)
   - `SMTP_SECURE` (`false`)
   - `SMTP_USER` / `SMTP_PASS` / `SMTP_FROM` (`FitSync <no-reply@yourdomain.com>`)
3. Mirror the same SMTP settings inside **Supabase → Auth → SMTP Settings**.
4. Test via `/settings` → **Send Test Weekly Digest**.

## 3. Production Reliability & Billing
- **Supabase Pro:** Enable automated daily backups and eliminate 7-day idle pausing.
- **Billing Webhooks (`subscriptions`):** Migration `0020_phase_3_5_subscriptions.sql` stores `plan_tier`, `seat_limit`, `status`, and `provider` (`razorpay` / `stripe`). Webhook handlers must write via `createAdminClient()` after verifying HMAC signatures.
- **Google OAuth Production Verification:** If offering Google Health API v4 past 100 test users, publish OAuth consent screen using live `/privacy` and `/terms` URLs and complete Google's restricted-scope verification + CASA Tier 2 assessment.
