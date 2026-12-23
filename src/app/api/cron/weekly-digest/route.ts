import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { getPublicEnv } from "@/lib/env";
import { isSmtpConfigured, sendMail } from "@/modules/mailer";
import { shiftDateString } from "@/modules/reports/aggregate";
import { renderWeeklyDigestEmail } from "@/modules/reports/email-template";
import { loadUserPeriodReport } from "@/modules/reports/loader";

export const dynamic = "force-dynamic";

function isAuthorized(request: Request): { ok: boolean; status: number; message: string } {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 16) {
    return { ok: false, status: 503, message: "CRON_SECRET is not configured properly." };
  }
  const auth = request.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return { ok: false, status: 401, message: "Unauthorized" };
  }
  return { ok: true, status: 200, message: "ok" };
}

async function runWeeklyDigest(request: Request) {
  const authCheck = isAuthorized(request);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.message }, { status: authCheck.status });
  }

  if (!isSmtpConfigured()) {
    return NextResponse.json({ error: "SMTP is not configured." }, { status: 503 });
  }

  const admin = createAdminClient();
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();

  const { data: profiles, error: profErr } = await admin
    .from("profiles")
    .select("id, full_name, timezone, notification_prefs_json");

  if (profErr) {
    return NextResponse.json({ error: profErr.message }, { status: 500 });
  }

  const emailById = new Map<string, string>();
  let page = 1;
  while (true) {
    const { data: authUsersData, error: usersErr } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (usersErr) {
      return NextResponse.json({ error: usersErr.message }, { status: 500 });
    }
    for (const u of authUsersData.users) {
      if (u.email) emailById.set(u.id, u.email);
    }
    if (authUsersData.users.length < 200) break;
    page += 1;
  }

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const p of profiles ?? []) {
    const prefs = (p.notification_prefs_json ?? {}) as { weekly_digest_email?: boolean };
    if (prefs.weekly_digest_email === false) {
      skipped += 1;
      continue;
    }

    const email = emailById.get(p.id);
    if (!email) {
      skipped += 1;
      continue;
    }

    const tz = p.timezone || DEFAULT_TIMEZONE;
    const endDate = getLocalDateString(new Date(), tz);
    const weekStart = shiftDateString(endDate, -6);

    // Idempotency guard: skip only if already SENT for this user + weekStart.
    // Failed sends can be retried once SMTP recovers.
    const { data: existing } = await admin
      .from("digest_logs")
      .select("id, status")
      .eq("user_id", p.id)
      .eq("week_start", weekStart)
      .maybeSingle();

    if (existing?.status === "sent") {
      skipped += 1;
      continue;
    }

    const { data: fitness } = await admin
      .from("fitness_profiles")
      .select("daily_steps_target, workouts_per_week")
      .eq("user_id", p.id)
      .maybeSingle();

    try {
      const report = await loadUserPeriodReport({
        supabase: admin,
        userId: p.id,
        endDate,
        periodDays: 7,
        dailyStepsTarget: fitness?.daily_steps_target ?? 8000,
        workoutsPerWeekTarget: fitness?.workouts_per_week ?? 4,
      });

      const rendered = renderWeeklyDigestEmail({
        userName: p.full_name || "Athlete",
        report,
        appUrl: NEXT_PUBLIC_APP_URL,
      });

      await sendMail({
        to: email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });

      await admin.from("digest_logs").upsert(
        {
          user_id: p.id,
          week_start: weekStart,
          week_end: endDate,
          status: "sent",
          error_text: "",
          sent_at: new Date().toISOString(),
        },
        { onConflict: "user_id,week_start" }
      );
      sent += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message.slice(0, 300) : "Unknown error";
      await admin.from("digest_logs").upsert(
        {
          user_id: p.id,
          week_start: weekStart,
          week_end: endDate,
          status: "failed",
          error_text: msg,
          sent_at: new Date().toISOString(),
        },
        { onConflict: "user_id,week_start" }
      );
      failed += 1;
    }
  }

  return NextResponse.json({
    ok: true,
    processed: (profiles ?? []).length,
    sent,
    skipped,
    failed,
  });
}

export async function GET(request: Request) {
  return runWeeklyDigest(request);
}

export async function POST(request: Request) {
  return runWeeklyDigest(request);
}
