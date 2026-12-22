import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Dumbbell,
  Footprints,
  Ruler,
  Scale,
  Sparkles,
  Target,
  Utensils,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { formatLength, formatWeight, normalizeUnitPrefs } from "@/lib/units";
import { GOAL_OPTIONS } from "@/modules/fitness/schemas";

const nextPhases = [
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
  let onboardingDone = false;
  let units = normalizeUnitPrefs(null);
  let latestWeightKg: number | null = null;
  let targetWeightKg: number | null = null;
  let latestWaistCm: number | null = null;
  let stepsTarget = 8000;
  let workoutsPerWeek = 4;
  let goalLabel = "Not set yet";
  let equipmentCount = 0;

  if (configured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const [
        { data: profile },
        { data: fitness },
        { data: latestWeight },
        { data: latestWaist },
        { data: latestBaseline },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, username, role, timezone, unit_prefs_json, onboarding_done")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("fitness_profiles")
          .select("goal_type, daily_steps_target, workouts_per_week, equipment_json")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("weight_logs")
          .select("weight_kg")
          .eq("user_id", user.id)
          .order("local_date", { ascending: false })
          .order("recorded_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("body_measurements")
          .select("value_cm")
          .eq("user_id", user.id)
          .eq("measurement_type", "waist")
          .order("local_date", { ascending: false })
          .order("measured_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("fitness_baselines")
          .select("target_weight_kg")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      displayName =
        profile?.full_name || profile?.username || user.email?.split("@")[0] || "Athlete";
      role = profile?.role ?? "USER";
      timezone = profile?.timezone ?? "Asia/Kolkata";
      onboardingDone = Boolean(profile?.onboarding_done);
      units = normalizeUnitPrefs(profile?.unit_prefs_json);
      latestWeightKg = latestWeight ? Number(latestWeight.weight_kg) : null;
      latestWaistCm = latestWaist ? Number(latestWaist.value_cm) : null;
      targetWeightKg = latestBaseline ? Number(latestBaseline.target_weight_kg) : null;
      stepsTarget = fitness?.daily_steps_target ?? 8000;
      workoutsPerWeek = fitness?.workouts_per_week ?? 4;
      goalLabel =
        GOAL_OPTIONS.find((g) => g.value === fitness?.goal_type)?.label ?? "Not set yet";
      equipmentCount = Array.isArray(fitness?.equipment_json)
        ? fitness.equipment_json.length
        : 0;
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#1e3346] bg-gradient-to-br from-[#0d1a26] to-[#0a2322] p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" /> Phase 1.2 Live
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">
              Welcome, {displayName}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              {onboardingDone
                ? `Active goal: ${goalLabel}. Log today's weight or measurements from Progress.`
                : "Complete your 2-minute onboarding to lock your starting fitness baseline."}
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

        {!onboardingDone && (
          <div className="mt-5">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              Complete Onboarding &amp; Baseline <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </section>

      {onboardingDone && (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Current Weight</span>
              <Scale className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">
              {latestWeightKg !== null ? formatWeight(latestWeightKg, units.weight) : "—"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Target: {targetWeightKg !== null ? formatWeight(targetWeightKg, units.weight) : "—"}
            </p>
          </div>

          <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Latest Waist</span>
              <Ruler className="h-4 w-4 text-cyan-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">
              {latestWaistCm !== null ? formatLength(latestWaistCm, units.circumference) : "—"}
            </p>
            <Link
              href="/progress"
              className="mt-1 inline-block text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              Log measurement →
            </Link>
          </div>

          <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Daily Steps Target</span>
              <Footprints className="h-4 w-4 text-emerald-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">
              {stepsTarget.toLocaleString()}
            </p>
            <p className="mt-1 text-xs text-slate-500">Manual logging in Phase 1.6</p>
          </div>

          <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Training Plan</span>
              <Target className="h-4 w-4 text-cyan-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-white">{workoutsPerWeek}x / wk</p>
            <p className="mt-1 text-xs text-slate-500">{equipmentCount} equipment item(s)</p>
          </div>
        </section>
      )}

      {!configured && (
        <section className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-100">
          <h2 className="font-semibold text-amber-300">Connect Supabase to enable live data</h2>
          <p className="mt-1 text-xs text-amber-100/85">
            Run <code>supabase/migrations/0002_phase_1_2_onboarding_baseline.sql</code> in your
            Supabase SQL Editor to create the Phase 1.2 tables.
          </p>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Up Next in MVP 1
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {nextPhases.map(({ phase, title, desc, icon: Icon }) => (
            <div
              key={phase}
              className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4 transition-colors hover:border-emerald-500/40"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-[#132433] px-2 py-0.5 text-xs font-bold text-emerald-400">
                  Phase {phase}
                </span>
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-2.5 text-sm font-bold text-white">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
