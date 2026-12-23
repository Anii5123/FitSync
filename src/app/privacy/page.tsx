import Link from "next/link";
import { FitSyncLogo } from "@/components/ui/logo";

export const metadata = {
  title: "Privacy Policy — FitSync",
};

export default function PrivacyPage() {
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
            <h1 className="text-2xl font-extrabold text-white">Privacy Policy</h1>
            <p className="mt-1 text-xs text-slate-400">Last updated: December 23, 2026</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">1. Data We Collect</h2>
            <p>
              FitSync stores only the fitness and account information you choose to enter: email,
              display name, username, body measurements, weight logs, meal logs, workout sessions,
              daily habits (steps, sleep, hydration), and optional private progress photos.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">2. Private by Default</h2>
            <p>
              Sensitive health fields (weight, waist, calorie intake, and progress photographs) are
              <strong> strictly private by default</strong>. Friends, groups, and gym coaches can
              never view them unless you explicitly enable sharing in your Buddy or Trainer consent
              settings. Progress photos are stored in an encrypted private bucket accessed only via
              short-lived signed URLs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">3. Google Health API Limited Use</h2>
            <p>
              If you voluntarily connect Google Health API v4, FitSync requests read-only step
              count access (<code>googlehealth.activity_and_fitness.readonly</code>) solely to
              display your daily step totals inside your account. OAuth tokens are encrypted at rest
              with AES-256-GCM. FitSync does not sell, advertise, or transfer Google user data to
              third parties, and complies with the Google API Services User Data Policy, including
              Limited Use requirements.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">4. AI Features (Gemini)</h2>
            <p>
              When you explicitly use optional AI meal parsing, food swaps, or coach explanations,
              only the prompt text you submit (along with diet preference and allergies) is sent to
              Google Gemini to generate structured suggestions. Daily usage is capped per user.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">5. Export &amp; Permanent Deletion</h2>
            <p>
              You own your data. You can download a full JSON copy of your account records or
              permanently delete your account (including all progress photos in Storage) at any time
              from <strong>Settings</strong>.
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
