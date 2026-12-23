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
  Trophy,
  Utensils,
} from "lucide-react";
import { QuickHabitsBar } from "@/components/dashboard/quick-habits-bar";
import { DayModeSelector } from "@/components/dashboard/day-mode-selector";
import { CompletionRing } from "@/components/dashboard/completion-ring";
import { LazyTrendCharts } from "@/components/charts/lazy-trend-charts";
import { computeGoalProgressPct } from "@/modules/fitness/goals";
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
  let activeGoals: Array<{
    id: string;
    goal_type: string;
    title: string;
    start_value: number | null;
    current_value: number | null;
    target_value: number;
    unit: string;
    status: string;
  }> = [];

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
        { data: goalsRaw },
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
        supabase
          .from("fitness_goals")
          .select("id, goal_type, title, start_value, current_value, target_value, unit, status")
          .eq("user_id", user.id)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(4),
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

      activeGoals = (goalsRaw ?? []).map((g) => ({
        id: g.id,
        goal_type: g.goal_type,
        title: (g as { title?: string }).title || g.goal_type.replace("_", " "),
        start_value: g.start_value !== null && g.start_value !== undefined ? Number(g.start_value) : null,
        current_value:
          g.current_value !== null && g.current_value !== undefined ? Number(g.current_value) : null,
        target_value: Number(g.target_value),
        unit: g.unit,
        status: g.status,
      }));
    }
  }

  const sleepHrs = sleepMinutes > 0 ? Number((sleepMinutes / 60).toFixed(1)) : 0;
  const calPct = Math.min(100, Math.round((caloriesIn / Math.max(1, caloriesTarget)) * 100));
  const proPct = Math.min(100, Math.round((proteinIn / Math.max(1, proteinTarget)) * 100));
  const stepPct = Math.min(100, Math.round((stepsToday / Math.max(1, stepsTarget)) * 100));
  const waterPct = Math.min(100, Math.round((waterMl / 2500) * 100));

  return (
    <div className="space-y-6">
      {/* Hero Summary */}
      <section className="relative overflow-hidden rounded-3xl border border-[#1e3346] bg-gradient-to-br from-[#0d1f2d] via-[#0d1a26] to-[#082221] p-6 shadow-xl shadow-black/25">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-10 h-44 w-44 rounded-full bg-cyan-500/10 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-0.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> FitSync Live
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-amber-300">
                <Flame className="h-3.5 w-3.5" /> {streak}-day streak
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Welcome, {displayName}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              {onboardingDone
                ? `Goal: ${goalLabel} · ${workoutsPerWeek} workouts/week · ${timezone}`
                : "Complete your 2-minute onboarding to lock your starting fitness baseline."}
            </p>

            {/* Quick Action Pills */}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/nutrition"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Utensils className="h-3.5 w-3.5" /> Log Meal
              </Link>
              <Link
                href="/workouts"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e3346] bg-[#07111a]/80 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-emerald-500/40 hover:text-white"
              >
                <Dumbbell className="h-3.5 w-3.5 text-emerald-400" /> Workouts
              </Link>
              <Link
                href="/coach"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e3346] bg-[#07111a]/80 px-3.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/40 hover:text-white"
              >
                <Sparkles className="h-3.5 w-3.5 text-cyan-400" /> Coach
              </Link>
            </div>
          </div>

          <CompletionRing value={completionPct} />
        </div>

        {!onboardingDone && (
          <div className="relative mt-5">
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
        <Link href="/progress" className="fs-card fs-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Weight</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
              <Scale className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-white">
            {latestWeightKg !== null ? formatWeight(latestWeightKg, units.weight) : "—"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Target: {targetWeightKg !== null ? formatWeight(targetWeightKg, units.weight) : "—"}
          </p>
        </Link>

        <Link href="/nutrition" className="fs-card fs-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Calories</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/12 text-amber-400">
              <Utensils className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-white">{caloriesIn}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            of {caloriesTarget} kcal · {mealsCompletedCount} meals
          </p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#07111a]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400 transition-all"
              style={{ width: `${calPct}%` }}
            />
          </div>
        </Link>

        <Link href="/nutrition" className="fs-card fs-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Protein</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/12 text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-white">{proteinIn}g</p>
          <p className="mt-0.5 text-[11px] text-slate-500">target {proteinTarget}g</p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#07111a]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-400 transition-all"
              style={{ width: `${proPct}%` }}
            />
          </div>
        </Link>

        <Link href="/workouts" className="fs-card fs-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Workout</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
              <Dumbbell className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold text-white">
            {workoutDoneToday ? "Done ✓" : "Planned"}
          </p>
          <p className="mt-1 truncate text-[11px] text-slate-500">
            {upcomingWorkoutName ?? "Pick a starter plan"}
          </p>
        </Link>

        <div className="fs-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Steps</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-400">
              <Footprints className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-white">
            {stepsToday.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">target {stepsTarget.toLocaleString()}</p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#07111a]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all"
              style={{ width: `${stepPct}%` }}
            />
          </div>
        </div>

        <div className="fs-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Water</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/12 text-cyan-400">
              <Droplets className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-white">{waterMl} ml</p>
          <p className="mt-0.5 text-[11px] text-slate-500">target 2,500 ml</p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#07111a]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all"
              style={{ width: `${waterPct}%` }}
            />
          </div>
        </div>

        <div className="fs-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Sleep</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/12 text-purple-400">
              <Moon className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-white">
            {sleepHrs > 0 ? `${sleepHrs}h` : "—"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">last night</p>
        </div>

        <Link href="/progress" className="fs-card fs-card-hover rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Waist</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500/12 text-teal-400">
              <Ruler className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2.5 text-2xl font-extrabold tabular-nums text-white">
            {latestWaistCm !== null ? formatLength(latestWaistCm, units.circumference) : "—"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">update in Progress</p>
        </Link>
      </section>

      {/* 1-Tap Manual Habits Bar */}
      <QuickHabitsBar
        currentSteps={stepsToday}
        currentWaterMl={waterMl}
        currentSleepHours={sleepHrs}
        stepsSource={stepsSource}
      />

      {/* Active Personal Goals Strip */}
      {activeGoals.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wider text-slate-400">
              <Trophy className="h-3.5 w-3.5 text-emerald-400" /> My Active Goals
            </h2>
            <Link href="/progress" className="text-xs font-semibold text-emerald-400 hover:underline">
              Manage Goals →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {activeGoals.map((g) => {
              const pct = computeGoalProgressPct({
                goalType: g.goal_type,
                startValue: g.start_value,
                currentValue: g.current_value,
                targetValue: g.target_value,
                status: g.status,
              });
              return (
                <Link key={g.id} href="/progress" className="fs-card fs-card-hover rounded-2xl p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-white">{g.title}</p>
                    <span className="text-xs font-extrabold tabular-nums text-emerald-300">
                      {pct}%
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] tabular-nums text-slate-400">
                    {g.current_value ?? "—"} / {g.target_value} {g.unit}
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#07111a]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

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
