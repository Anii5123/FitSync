import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isGoogleHealthConfigured } from "@/modules/activity/google-health";
import { syncUserGoogleHealthSteps } from "@/modules/activity/sync";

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

async function runStepSync(request: Request) {
  const authCheck = isAuthorized(request);
  if (!authCheck.ok) {
    return NextResponse.json({ error: authCheck.message }, { status: authCheck.status });
  }

  if (!isGoogleHealthConfigured()) {
    return NextResponse.json({ ok: true, skipped: true, reason: "Google Health OAuth not configured" });
  }

  const admin = createAdminClient();
  const { data: conns, error } = await admin
    .from("external_connections")
    .select("user_id")
    .eq("provider", "google_health")
    .eq("status", "connected");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let synced = 0;
  let preserved = 0;
  let noData = 0;
  let errors = 0;

  for (const c of conns ?? []) {
    const res = await syncUserGoogleHealthSteps(c.user_id);
    if (res.status === "synced") synced += 1;
    else if (res.status === "manual_override_preserved") preserved += 1;
    else if (res.status === "no_data") noData += 1;
    else errors += 1;
  }

  return NextResponse.json({
    ok: true,
    total: (conns ?? []).length,
    synced,
    manualOverridePreserved: preserved,
    noData,
    errors,
  });
}

export async function GET(request: Request) {
  return runStepSync(request);
}

export async function POST(request: Request) {
  return runStepSync(request);
}
