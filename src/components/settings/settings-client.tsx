"use client";

import { useState, useTransition } from "react";
import {
  AlertTriangle,
  Bell,
  Download,
  Mail,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  deleteAccountAction,
  sendTestDigestEmailAction,
  updateNotificationPrefsAction,
} from "@/app/(app)/settings/actions";

export interface NotificationPrefs {
  weekly_digest_email: boolean;
  buddy_invite_email: boolean;
  challenge_updates: boolean;
}

export function SettingsClient({
  initialPrefs,
  userEmail,
  smtpReady,
}: {
  initialPrefs: NotificationPrefs;
  userEmail: string;
  smtpReady: boolean;
}) {
  const [prefs, setPrefs] = useState<NotificationPrefs>(initialPrefs);
  const [confirmText, setConfirmText] = useState("");
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [digestNotice, setDigestNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const [pendingSave, startSave] = useTransition();
  const [pendingDigest, startDigest] = useTransition();
  const [pendingDelete, startDelete] = useTransition();

  function handleSavePrefs() {
    setNotice(null);
    startSave(async () => {
      const res = await updateNotificationPrefsAction(prefs);
      if (res.error) setNotice({ type: "err", text: res.error });
      else setNotice({ type: "ok", text: res.success ?? "Saved." });
    });
  }

  function handleTestDigest() {
    setDigestNotice(null);
    startDigest(async () => {
      const res = await sendTestDigestEmailAction();
      if (res.error) setDigestNotice({ type: "err", text: res.error });
      else setDigestNotice({ type: "ok", text: res.success ?? "Sent." });
    });
  }

  function handleDelete() {
    setDeleteErr(null);
    startDelete(async () => {
      const res = await deleteAccountAction(confirmText);
      if (res?.error) setDeleteErr(res.error);
    });
  }

  return (
    <div className="space-y-6">
      {/* Notification Preferences */}
      <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <Bell className="h-3.5 w-3.5" />
          Notification Preferences
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Choose which emails FitSync sends to <span className="text-slate-200">{userEmail}</span>.
        </p>

        <div className="mt-4 space-y-3">
          <ToggleRow
            label="Weekly Digest Email"
            desc="Sunday summary with avg steps, workouts, sleep, meal adherence, and body trend."
            checked={prefs.weekly_digest_email}
            onChange={(v) => setPrefs((p) => ({ ...p, weekly_digest_email: v }))}
          />
          <ToggleRow
            label="Buddy Invite Emails"
            desc="Email alerts when friends send buddy requests or invites."
            checked={prefs.buddy_invite_email}
            onChange={(v) => setPrefs((p) => ({ ...p, buddy_invite_email: v }))}
          />
          <ToggleRow
            label="Challenge Updates"
            desc="Opt in to private group challenge milestones and reminders."
            checked={prefs.challenge_updates}
            onChange={(v) => setPrefs((p) => ({ ...p, challenge_updates: v }))}
          />
        </div>

        {notice && (
          <p
            className={`mt-3 rounded-lg px-3 py-2 text-xs ${
              notice.type === "ok"
                ? "bg-emerald-500/10 text-emerald-300"
                : "bg-rose-500/10 text-rose-300"
            }`}
          >
            {notice.text}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={pendingSave}
            onClick={handleSavePrefs}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
          >
            {pendingSave ? "Saving..." : "Save Preferences"}
          </button>

          <button
            type="button"
            disabled={pendingDigest || !smtpReady}
            onClick={handleTestDigest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e3346] bg-[#07111a] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-white disabled:opacity-50"
          >
            <Mail className="h-3.5 w-3.5" />
            {pendingDigest ? "Sending..." : "Send Test Weekly Digest"}
          </button>
        </div>

        {!smtpReady && (
          <p className="mt-2 text-[11px] text-amber-300/80">
            Gmail SMTP is not configured in this environment yet.
          </p>
        )}
        {digestNotice && (
          <p
            className={`mt-3 rounded-lg px-3 py-2 text-xs ${
              digestNotice.type === "ok"
                ? "bg-emerald-500/10 text-emerald-300"
                : "bg-rose-500/10 text-rose-300"
            }`}
          >
            {digestNotice.text}
          </p>
        )}
      </section>

      {/* Privacy & Data Export */}
      <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          Privacy & Data Export
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Download a complete JSON copy of your profile, weight & measurement logs, meals, workouts,
          habits, recommendations, buddy sharing settings, and photo metadata. Private photos remain
          owner-only inside encrypted Storage.
        </p>

        <a
          href="/api/export"
          className="mt-4 inline-flex items-center gap-2 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20"
        >
          <Download className="h-3.5 w-3.5" />
          Download My Data (JSON)
        </a>
      </section>

      {/* Danger Zone: Account Deletion */}
      <section className="rounded-2xl border border-rose-500/30 bg-[#0d1a26] p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          Danger Zone — Delete Account
        </div>
        <p className="mt-1 text-xs text-slate-400">
          This permanently deletes your FitSync account, all fitness logs, meal/workout history,
          buddy links, and every private progress photo stored in Supabase Storage. This action cannot
          be undone.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder='Type "DELETE" to confirm'
            className="w-full max-w-xs rounded-lg border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-rose-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={pendingDelete || confirmText.trim().toUpperCase() !== "DELETE"}
            onClick={handleDelete}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {pendingDelete ? "Deleting..." : "Permanently Delete Account"}
          </button>
        </div>
        {deleteErr && (
          <p className="mt-3 rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {deleteErr}
          </p>
        )}
      </section>
    </div>
  );
}

function ToggleRow({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#1e3346]/70 bg-[#07111a]/60 px-4 py-3">
      <div>
        <div className="text-sm font-semibold text-white">{label}</div>
        <div className="text-xs text-slate-400">{desc}</div>
      </div>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-emerald-500"
      />
    </label>
  );
}
