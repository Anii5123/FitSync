import Link from "next/link";
import { FitSyncLogo } from "@/components/ui/logo";

export const metadata = {
  title: "Terms of Service — FitSync",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#07111a] px-4 py-10 text-slate-200 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <FitSyncLogo />
          <Link href="/" className="text-xs font-semibold text-emerald-400 hover:underline">
            ← Back to Home
          </Link>
        </div>

        <article className="space-y-5 rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-6 sm:p-8 text-sm leading-relaxed text-slate-300">
          <div>
            <h1 className="text-2xl font-extrabold text-white">Terms of Service</h1>
            <p className="mt-1 text-xs text-slate-400">Last updated: December 23, 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">1. Not Medical Advice</h2>
            <p>
              FitSync is a personal fitness tracking, habit, and coaching software platform. It does
              not diagnose medical conditions, prescribe medication, or replace guidance from a
              qualified physician or registered dietitian. Consult a healthcare professional before
              making major dietary or training changes.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">2. Accounts &amp; Security</h2>
            <p>
              You are responsible for maintaining the confidentiality of your account credentials
              and for activity under your account. FitSync reserves the right to suspend accounts
              that attempt to bypass row-level security, abuse API quotas, or harass other members.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">3. Gym &amp; Coach Workspaces</h2>
            <p>
              Organization admins manage team roles and invite links strictly within their own
              tenant workspace. Coaches may only view sensitive client metrics (weight, calories)
              when the client explicitly consents.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">4. Service Availability</h2>
            <p>
              FitSync is provided &ldquo;as is&rdquo; without warranties of uninterrupted uptime.
              You may export your personal data in JSON format or delete your account at any time.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
