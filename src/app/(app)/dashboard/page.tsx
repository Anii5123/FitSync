import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Droplets,
  Dumbbell,
  Flame,
  Footprints,
  Moon,
  Ruler,
  Scale,
  Sparkles,
  Utensils,
} from "lucide-react";
import { QuickHabitsBar } from "@/components/dashboard/quick-habits-bar";
import { DayModeSelector } from "@/components/dashboard/day-mode-selector";
import { LazyTrendCharts } from "@/components/charts/lazy-trend-charts";
import type { TrendPoint } from "@/components/charts/trend-charts";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import {
  displayLengthValue,
  displayWeightValue,
  formatLength,
  formatWeight,
  normalizeUnitPrefs,
} from "@/lib/units";
import { GOAL_OPTIONS } from "@/modules/fitness/schemas";
import { estimateDefaultTargets, sumMacros } from "@/modules/nutrition/calc";
import { computeConsistencyStreak, computeDailyCompletion } from "@/modules/habits/scoring";
import { isValidDayMode, type DayMode } from "@/modules/habits/day-mode";

export default async function DashboardPage() {
  const configured = isSupabaseConfigured();

  let displayName = "Athlete";
  let timezone = DEFAULT_TIMEZONE;
  let onboardingDone = false;
  let units = normalizeUnitPrefs(null);
  let goalLabel = "Not set yet";
  let stepsTarget = 8000;
  let workoutsPerWeek = 4;
  let caloriesIn = 0;
  let caloriesTarget = 1800;
  let proteinIn = 0;
  let proteinTarget = 110;
  let stepsToday = 0;
  let stepsSource: "manual" | "google_health" = "manual";
  let waterMl = 0;
  let sleepMinutes = 0;
  let workoutDoneToday = false;
  let latestWeightKg: number | null = null;
  let targetWeightKg: number | null = null;
  let latestWaistCm: number | null = null;
  let completionPct = 0;
  let streak = 0;
  let dayMode: DayMode = "normal";
  let topRec: { rule_code: string; trigger_summary: string; explanation: string } | null = null;
  let upcomingWorkoutName: string | null = null;
  let weightTrend: TrendPoint[] = [];
  let waistTrend: TrendPoint[] = [];
  let stepsTrend: TrendPoint[] = [];
  let proteinTrend: TrendPoint[] = [];
  let mealsCompletedCount = 0;

  if (configured) {
    const user = await getCurrentUser();
    const supabase = user ? await createClient() : null;

    if (user && supabase) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, username, timezone, unit_prefs_json, onboarding_done")
        .eq("id", user.id)
        .maybeSingle();

      displayName =
        profile?.full_name || profile?.username || user.email?.split("@")[0] || "Athlete";
      timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
      onboardingDone = Boolean(profile?.onboarding_done);
      units = normalizeUnitPrefs(profile?.unit_prefs_json);

      const today = getLocalDateString(new Date(), timezone);

      const [
        { data: fitness },
        { data: targetRow },
        { data: weightsRaw },
        { data: waistRaw },
        { data: baselineRow },
        { data: todayMeals },
        { data: activityHistory },
        { data: sleepToday },
        { data: hydrationToday },
        { data: workoutsToday },
        { data: summaryHistory },
        { data: recRow },
        { data: activePlan },
        { data: recentMealLogs },
      ] = await Promise.all([
        supabase
          .from("fitness_profiles")
          .select("goal_type, daily_steps_target, workouts_per_week")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("nutrition_targets")
          .select("calories, protein_g")
          .eq("user_id", user.id)
          .lte("effective_from", today)
          .or(`effective_to.is.null,effective_to.gte.${today}`)
          .order("effective_from", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("weight_logs")
          .select("local_date, weight_kg")
          .eq("user_id", user.id)
          .order("local_date", { ascending: false })
          .limit(20),
        supabase
          .from("body_measurements")
          .select("local_date, value_cm")
          .eq("user_id", user.id)
          .eq("measurement_type", "waist")
          .order("local_date", { ascending: false })
          .limit(12),
        supabase
          .from("fitness_baselines")
          .select("target_weight_kg")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("meal_logs")
          .select("meal_type, status, meal_log_items(calories, protein_g, carbs_g, fat_g)")
          .eq("user_id", user.id)
          .eq("local_date", today),
        supabase
          .from("activity_logs")
          .select("local_date, steps, source")
          .eq("user_id", user.id)
          .order("local_date", { ascending: false })
          .limit(14),
        supabase
          .from("sleep_logs")
          .select("sleep_minutes")
          .eq("user_id", user.id)
          .eq("sleep_date", today)
          .maybeSingle(),
        supabase
          .from("hydration_logs")
          .select("water_ml")
          .eq("user_id", user.id)
          .eq("local_date", today),
        supabase
          .from("workout_sessions")
          .select("id")
          .eq("user_id", user.id)
          .eq("local_date", today)
          .not("completed_at", "is", null),
        supabase
          .from("daily_summaries")
          .select("local_date, completion_pct, day_mode")
          .eq("user_id", user.id)
          .order("local_date", { ascending: false })
          .limit(60),
        supabase
          .from("recommendations")
          .select("rule_code, trigger_summary, explanation")
          .eq("user_id", user.id)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("workout_plans")
          .select("workout_days(day_number, name)")
          .eq("user_id", user.id)
          .eq("is_active", true)
          .limit(1)
          .maybeSingle(),
        supabase
          .from("meal_logs")
          .select("local_date, meal_log_items(protein_g)")
          .eq("user_id", user.id)
          .order("local_date", { ascending: false })
          .limit(60),
      ]);

      goalLabel =
        GOAL_OPTIONS.find((g) => g.value === fitness?.goal_type)?.label ?? "Fat Loss";
      stepsTarget = fitness?.daily_steps_target ?? 8000;
      workoutsPerWeek = fitness?.workouts_per_week ?? 4;

      latestWeightKg = weightsRaw?.[0] ? Number(weightsRaw[0].weight_kg) : null;
      latestWaistCm = waistRaw?.[0] ? Number(waistRaw[0].value_cm) : null;
      targetWeightKg = baselineRow ? Number(baselineRow.target_weight_kg) : null;

      const fallback = estimateDefaultTargets(
        latestWeightKg ?? 68,
        (fitness?.goal_type as "fat_loss" | "muscle_gain" | "recomposition" | "maintenance") ??
          "fat_loss"
      );
      caloriesTarget = targetRow ? Number(targetRow.calories) : fallback.calories;
      proteinTarget = targetRow ? Number(targetRow.protein_g) : fallback.protein_g;

      const todayItems = (todayMeals ?? []).flatMap((l) =>
        Array.isArray(l.meal_log_items)
          ? l.meal_log_items.map((i) => ({
              calories: Number(i.calories),
              protein_g: Number(i.protein_g),
              carbs_g: Number(i.carbs_g),
              fat_g: Number(i.fat_g),
            }))
          : []
      );
      const macros = sumMacros(todayItems);
      caloriesIn = macros.calories;
      proteinIn = macros.protein_g;
      mealsCompletedCount = (todayMeals ?? []).filter((m) => m.status === "completed").length;

      const todayActivity = (activityHistory ?? []).find((a) => a.local_date === today) as
        | { local_date: string; steps: number; source?: string }
        | undefined;
      stepsToday = Number(todayActivity?.steps ?? 0);
      stepsSource = todayActivity?.source === "google_health" ? "google_health" : "manual";
      sleepMinutes = Number(sleepToday?.sleep_minutes ?? 0);
      waterMl = (hydrationToday ?? []).reduce((s, h) => s + Number(h.water_ml), 0);
      workoutDoneToday = (workoutsToday ?? []).length > 0;

      completionPct = computeDailyCompletion({
        mealsLoggedCount: mealsCompletedCount,
        proteinConsumedG: proteinIn,
        proteinTargetG: proteinTarget,
        stepsToday,
        stepsTarget,
        waterMl,
        sleepMinutes,
        workoutDone: workoutDoneToday,
      });

      const scoreList = [
        { localDate: today, score: completionPct },
        ...(summaryHistory ?? [])
          .filter((s) => s.local_date !== today)
          .map((s) => ({ localDate: s.local_date, score: Number(s.completion_pct) })),
      ];
      streak = computeConsistencyStreak(scoreList, today);

      const todaySummary = (summaryHistory ?? []).find((s) => s.local_date === today) as
        | { day_mode?: string }
        | undefined;
      if (todaySummary && isValidDayMode(todaySummary.day_mode)) {
        dayMode = todaySummary.day_mode;
      }

      topRec = recRow ?? null;

      const days = Array.isArray(activePlan?.workout_days)
        ? [...activePlan.workout_days].sort((a, b) => Number(a.day_number) - Number(b.day_number))
        : [];
      upcomingWorkoutName = days[0]?.name ?? null;

      // Build ascending chart trends
      weightTrend = [...(weightsRaw ?? [])]
        .reverse()
        .map((w) => ({
          date: w.local_date,
          value: displayWeightValue(Number(w.weight_kg), units.weight),
        }));

      waistTrend = [...(waistRaw ?? [])]
        .reverse()
        .map((m) => ({
          date: m.local_date,
          value: displayLengthValue(Number(m.value_cm), units.circumference),
        }));

      stepsTrend = [...(activityHistory ?? [])]
        .reverse()
        .map((a) => ({ date: a.local_date, value: Number(a.steps) }));

      const proteinByDate = new Map<string, number>();
      (recentMealLogs ?? []).forEach((ml) => {
        const sumP = Array.isArray(ml.meal_log_items)
          ? ml.meal_log_items.reduce((acc, i) => acc + Number(i.protein_g), 0)
          : 0;
        proteinByDate.set(ml.local_date, Math.round((proteinByDate.get(ml.local_date) ?? 0) + sumP));
      });
      proteinTrend = [...proteinByDate.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .slice(-14)
        .map(([date, value]) => ({ date, value }));
    }
  }

  const sleepHrs = sleepMinutes > 0 ? Number((sleepMinutes / 60).toFixed(1)) : 0;

  return (
    <div className="space-y-6">
      {/* Hero Summary */}
      <section className="rounded-2xl border border-[#1e3346] bg-gradient-to-br from-[#0d1a26] to-[#0a2322] p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> MVP 2 Complete
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                <Flame className="h-3.5 w-3.5" /> {streak}-day streak
              </span>
            </div>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white">
              Welcome, {displayName}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {onboardingDone
                ? `Goal: ${goalLabel} · ${workoutsPerWeek} workouts/week · ${timezone}`
                : "Complete your 2-minute onboarding to lock your starting fitness baseline."}
            </p>
          </div>

          <div className="flex flex-col items-end">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Today&apos;s Completion
            </p>
            <p className="text-4xl font-extrabold text-emerald-400">{completionPct}%</p>
            <div className="mt-1.5 h-2 w-40 overflow-hidden rounded-full bg-[#07111a]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>
        </div>

        {!onboardingDone && (
          <div className="mt-5">
            <Link
              href="/onboarding"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Complete Onboarding &amp; Baseline <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </section>

      {/* 1-Tap Today's Mode (handles varying daily work/travel schedules) */}
      <DayModeSelector initialMode={dayMode} />

      {/* Active Adaptive Recommendation Callout */}
      {topRec && (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Adaptive Suggestion · {topRec.rule_code.replace("_", " ")}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white">{topRec.trigger_summary}</p>
              <p className="mt-0.5 text-xs text-slate-300">{topRec.explanation}</p>
            </div>
          </div>
          <Link
            href="/coach"
            className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Review in Coach →
          </Link>
        </section>
      )}

      {/* Daily KPI Grid */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href="/progress"
          className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4 transition-colors hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Weight</span>
            <Scale className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {latestWeightKg !== null ? formatWeight(latestWeightKg, units.weight) : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Target: {targetWeightKg !== null ? formatWeight(targetWeightKg, units.weight) : "—"}
          </p>
        </Link>

        <Link
          href="/nutrition"
          className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4 transition-colors hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Calories</span>
            <Utensils className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">{caloriesIn}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">of {caloriesTarget} kcal · {mealsCompletedCount} meals</p>
        </Link>

        <Link
          href="/nutrition"
          className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4 transition-colors hover:border-cyan-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Protein</span>
            <Sparkles className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">{proteinIn}g</p>
          <p className="mt-0.5 text-[11px] text-slate-500">target {proteinTarget}g</p>
        </Link>

        <Link
          href="/workouts"
          className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4 transition-colors hover:border-emerald-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Workout</span>
            <Dumbbell className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {workoutDoneToday ? "Done ✓" : "Planned"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {upcomingWorkoutName ?? "Pick a starter plan"}
          </p>
        </Link>

        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Steps</span>
            <Footprints className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {stepsToday.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">target {stepsTarget.toLocaleString()}</p>
        </div>

        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Water</span>
            <Droplets className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">{waterMl} ml</p>
          <p className="mt-0.5 text-[11px] text-slate-500">target 2,500 ml</p>
        </div>

        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Sleep</span>
            <Moon className="h-4 w-4 text-purple-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {sleepHrs > 0 ? `${sleepHrs}h` : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">last night</p>
        </div>

        <Link
          href="/progress"
          className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4 transition-colors hover:border-cyan-500/40"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Waist</span>
            <Ruler className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white">
            {latestWaistCm !== null ? formatLength(latestWaistCm, units.circumference) : "—"}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">update in Progress</p>
        </Link>
      </section>

      {/* 1-Tap Manual Habits Bar */}
      <QuickHabitsBar
        currentSteps={stepsToday}
        currentWaterMl={waterMl}
        currentSleepHours={sleepHrs}
        stepsSource={stepsSource}
      />

      {/* Trend Charts */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Transformation &amp; Habit Trends
        </h2>
        <LazyTrendCharts
          weightUnit={units.weight}
          circumferenceUnit={units.circumference}
          stepsTarget={stepsTarget}
          proteinTarget={proteinTarget}
          weightTrend={weightTrend}
          waistTrend={waistTrend}
          stepsTrend={stepsTrend}
          proteinTrend={proteinTrend}
        />
      </section>
    </div>
  );
}
