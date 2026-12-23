"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { getPublicEnv } from "@/lib/env";
import { isSmtpConfigured, sendMail } from "@/modules/mailer";
import { renderWeeklyDigestEmail } from "@/modules/reports/email-template";
import { loadUserPeriodReport } from "@/modules/reports/loader";
import { syncUserGoogleHealthSteps } from "@/modules/activity/sync";

const notificationPrefsSchema = z.object({
  weekly_digest_email: z.boolean(),
  buddy_invite_email: z.boolean(),
  challenge_updates: z.boolean(),
});

export async function updateNotificationPrefsAction(input: {
  weekly_digest_email: boolean;
  buddy_invite_email: boolean;
  challenge_updates: boolean;
}): Promise<{ error?: string; success?: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const parsed = notificationPrefsSchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid notification preferences." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ notification_prefs_json: parsed.data })
    .eq("id", user.id);

  if (error) {
    return {
      error: error.message.includes("notification_prefs_json")
        ? "Run supabase/migrations/0013_phase_2_6_notifications_reports.sql in Supabase first."
        : error.message,
    };
  }

  revalidatePath("/settings");
  revalidatePath("/reports");
  return { success: "Notification preferences saved." };
}

export async function syncGoogleHealthNowAction(): Promise<{ error?: string; success?: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const res = await syncUserGoogleHealthSteps(user.id);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  if (!res.ok) return { error: res.message };
  return { success: res.message };
}

export async function disconnectGoogleHealthAction(): Promise<{ error?: string; success?: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const admin = createAdminClient();
  const { error } = await admin
    .from("external_connections")
    .update({
      access_token_enc: null,
      refresh_token_enc: null,
      status: "disconnected",
      last_error: "",
    })
    .eq("user_id", user.id)
    .eq("provider", "google_health");

  if (error) return { error: error.message };

  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { success: "Google Health disconnected. Manual step logging stays active." };
}

export async function sendTestDigestEmailAction(): Promise<{ error?: string; success?: string }> {
  const user = await getCurrentUser();
  if (!user || !user.email) return { error: "Please sign in with an email account first." };
  if (!isSmtpConfigured()) {
    return { error: "SMTP is not configured yet (check SMTP_USER / SMTP_PASS env vars)." };
  }

  const supabase = await createClient();
  const [{ data: profile }, { data: fitness }] = await Promise.all([
    supabase.from("profiles").select("full_name, timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("fitness_profiles")
      .select("daily_steps_target, workouts_per_week")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const endDate = getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);
  const report = await loadUserPeriodReport({
    supabase,
    userId: user.id,
    endDate,
    periodDays: 7,
    dailyStepsTarget: fitness?.daily_steps_target ?? 8000,
    workoutsPerWeekTarget: fitness?.workouts_per_week ?? 4,
  });

  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const rendered = renderWeeklyDigestEmail({
    userName: profile?.full_name || "Athlete",
    report,
    appUrl: NEXT_PUBLIC_APP_URL,
  });

  try {
    await sendMail({
      to: user.email,
      subject: `[Test] ${rendered.subject}`,
      html: rendered.html,
      text: rendered.text,
    });
    return { success: `Test weekly digest sent to ${user.email}.` };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not send test digest email." };
  }
}

export async function deleteAccountAction(confirmation: string): Promise<{ error?: string }> {
  if (confirmation.trim().toUpperCase() !== "DELETE") {
    return { error: 'Please type "DELETE" to permanently remove your account.' };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const admin = createAdminClient();

  // 1. Purge ALL private progress photos in Supabase Storage under {user.id}/ (paginated)
  try {
    while (true) {
      const { data: files } = await admin.storage
        .from("progress-photos")
        .list(user.id, { limit: 100 });

      if (!files || files.length === 0) break;
      const paths = files.map((f) => `${user.id}/${f.name}`);
      await admin.storage.from("progress-photos").remove(paths);
      if (files.length < 100) break;
    }
  } catch {
    // Bucket might not exist yet if 0011 wasn't run; safe to proceed with auth delete.
  }

  // 2. Delete auth user (cascades all user rows across public.* via ON DELETE CASCADE)
  const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
  if (deleteErr) {
    return { error: `Account deletion failed: ${deleteErr.message}` };
  }

  // 3. Clear session cookies cleanly
  const supabase = await createClient();
  await supabase.auth.signOut();

  redirect("/login?deleted=1");
}
