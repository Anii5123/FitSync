import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, Settings, UserCog } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { isSmtpConfigured } from "@/modules/mailer";
import { SettingsClient, type NotificationPrefs } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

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
            Manage email digests, export all personal data, or delete your account permanently.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
      />
    </div>
  );
}
