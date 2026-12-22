import {
  Activity,
  CheckCircle2,
  Clock,
  Dumbbell,
  Footprints,
  Scale,
  Sparkles,
  Utensils,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

const nextPhases = [
  { phase: "1.2", title: "Onboarding & Baseline", desc: "Body stats, goal, equipment, diet & timezone", icon: Scale },
  { phase: "1.3", title: "Nutrition & Indian Foods", desc: "150–200 staple foods + 1-tap fast meal logging", icon: Utensils },
  { phase: "1.4", title: "Workouts & Gym→Home", desc: "60–80 exercises + 3 swaps each + session runner", icon: Dumbbell },
  { phase: "1.5", title: "Adaptive Rule Engine", desc: "Missed meal & 25-min workout safe adjustments", icon: Sparkles },
  { phase: "1.6", title: "Habits, Charts & PWA", desc: "Manual steps/sleep/water + trend charts", icon: Footprints },
];

export default async function DashboardPage() {
  const configured = isSupabaseConfigured();
  let displayName = "Athlete";
  let role = "USER";
  let timezone = "Asia/Kolkata";

  if (configured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, username, role, timezone")
        .eq("id", user.id)
        .maybeSingle();

      displayName =
        profile?.full_name || profile?.username || user.email?.split("@")[0] || "Athlete";
      role = profile?.role ?? "USER";
      timezone = profile?.timezone ?? "Asia/Kolkata";
    }
  }

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[#1e3346] bg-gradient-to-br from-[#0d1a26] to-[#0a2322] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Phase 1.1 Foundation Ready
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white">
              Welcome, {displayName}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Authentication, Row Level Security, multi-tenant schema foundations, and the
              swap-ready Gmail SMTP adapter are in place.
            </p>
          </div>
          <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/80 px-4 py-3 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              Role: <span className="font-semibold text-white">{role}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
              Timezone: <span className="font-semibold text-white">{timezone}</span>
            </div>
          </div>
        </div>
      </section>

      {!configured && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-100">
          <h2 className="font-semibold text-amber-300">Connect Supabase to enable live auth</h2>
          <p className="mt-1 text-xs text-amber-100/85">
            Copy <code>.env.example</code> to <code>.env.local</code>, add your Supabase project
            URL/keys + Gmail App Password, and run{" "}
            <code>supabase/migrations/0001_phase_1_1_foundation.sql</code> in the Supabase SQL
            Editor.
          </p>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Up Next in MVP 1
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {nextPhases.map(({ phase, title, desc, icon: Icon }) => (
            <div
              key={phase}
              className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 transition-colors hover:border-emerald-500/40"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-[#132433] px-2 py-0.5 text-xs font-bold text-emerald-400">
                  Phase {phase}
                </span>
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 text-sm font-bold text-white">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
