import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, Settings, UserCog } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/auth";
import { isSmtpConfigured } from "@/modules/mailer";
import { isGoogleHealthConfigured } from "@/modules/activity/google-health";
import { isEncryptionKeyConfigured } from "@/lib/crypto";
import {
  SettingsClient,
  type GoogleHealthStatus,
  type NotificationPrefs,
} from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ gh?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("notification_prefs_json")
    .eq("id", user.id)
    .maybeSingle();

  const raw = (profile?.notification_prefs_json ?? {}) as Partial<NotificationPrefs>;
  const initialPrefs: NotificationPrefs = {
    weekly_digest_email: raw.weekly_digest_email ?? true,
    buddy_invite_email: raw.buddy_invite_email ?? true,
    challenge_updates: raw.challenge_updates ?? true,
  };

  let googleHealth: GoogleHealthStatus = {
    configured: isGoogleHealthConfigured() && isEncryptionKeyConfigured(),
    status: "disconnected",
    lastSyncedAt: null,
    lastError: "",
  };

  try {
    const admin = createAdminClient();
    const { data: conn } = await admin
      .from("external_connections")
      .select("status, last_synced_at, last_error")
      .eq("user_id", user.id)
      .eq("provider", "google_health")
      .maybeSingle();

    if (conn) {
      googleHealth = {
        ...googleHealth,
        status: (conn.status as GoogleHealthStatus["status"]) ?? "disconnected",
        lastSyncedAt: conn.last_synced_at ?? null,
        lastError: conn.last_error ?? "",
      };
    }
  } catch {
    // Migration 0014 may not be applied yet; keep safe disconnected UI state
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Settings className="h-3.5 w-3.5" />
            Account & Privacy
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">Settings</h1>
          <p className="text-xs text-slate-400">
            Manage Google Health step sync, email digests, JSON export, or permanent account
            deletion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <UserCog className="h-3.5 w-3.5" />
            Fitness Profile
          </Link>
          <Link
            href="/reports"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Reports
          </Link>
        </div>
      </div>

      <SettingsClient
        initialPrefs={initialPrefs}
        userEmail={user.email ?? ""}
        smtpReady={isSmtpConfigured()}
        googleHealth={googleHealth}
        ghNotice={params.gh ?? null}
      />
    </div>
  );
}
