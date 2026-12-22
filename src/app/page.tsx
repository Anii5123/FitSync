import Link from "next/link";
import { ArrowRight, CheckCircle2, Dumbbell, ShieldCheck, Sparkles, Utensils } from "lucide-react";
import { FitSyncLogo } from "@/components/ui/logo";
import { isSupabaseConfigured } from "@/lib/env";
import { isSmtpConfigured } from "@/modules/mailer";

const highlights = [
  {
    icon: Sparkles,
    title: "Adaptive Daily Coach",
    description:
      "Missed breakfast or only have 25 minutes to train? FitSync adjusts safely without guilt or starvation rules.",
  },
  {
    icon: Utensils,
    title: "Indian Portion Tracking",
    description:
      "Built for real homemade food—katori, roti, tbsp, and piece servings—with fast one-tap logging.",
  },
  {
    icon: Dumbbell,
    title: "Gym-to-Home Continuity",
    description:
      "Swap exercises by movement pattern when switching between gym equipment and 5 kg home dumbbells.",
  },
  {
    icon: ShieldCheck,
    title: "Private Buddy Accountability",
    description:
      "Weight, measurements, meals, and progress photos stay locked private unless you explicitly share them.",
  },
];

export default function HomePage() {
  const supabaseReady = isSupabaseConfigured();
  const smtpReady = isSmtpConfigured();

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-full bg-emerald-500/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 -left-24 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <FitSyncLogo />
        <nav className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            Get started
          </Link>
        </nav>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-14 sm:pt-20">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-300">
            Phase 1.1 Live · Foundation &amp; Auth
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Your fitness. Your people.{" "}
            <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              Your progress.
            </span>
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-300">
            FitSync is an adaptive personal fitness platform built for real life—adjusting meals
            and workouts when schedules break, tracking full body transformation, and keeping
            friends accountable privately.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition-colors hover:bg-emerald-400"
            >
              Start Phase 1.1 <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-[#1e3346] bg-[#0d1a26] px-6 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500"
            >
              Open dashboard
            </Link>
          </div>

          {(!supabaseReady || !smtpReady) && (
            <div className="mt-8 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              <p className="font-semibold">Local setup status (.env.local)</p>
              <ul className="mt-2 space-y-1 text-xs text-amber-100/90">
                <li className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${supabaseReady ? "text-emerald-400" : "text-amber-400"}`}
                  />
                  Supabase keys: {supabaseReady ? "Configured" : "Add NEXT_PUBLIC_SUPABASE_URL & ANON_KEY"}
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${smtpReady ? "text-emerald-400" : "text-amber-400"}`}
                  />
                  Gmail SMTP: {smtpReady ? "Configured" : "Add SMTP_USER & 16-char App Password"}
                </li>
              </ul>
            </div>
          )}
        </div>

        <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {highlights.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-2xl border border-[#1e3346] bg-[#0d1a26]/80 p-5 backdrop-blur"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-sm font-bold text-white">{title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{description}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
