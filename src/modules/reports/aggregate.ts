export interface PeriodReportInput {
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string; // YYYY-MM-DD inclusive
  periodDays: number;
  dailyStepsTarget: number;
  workoutsPerWeekTarget: number;
  activityLogs: Array<{ local_date: string; steps: number }>;
  sleepLogs: Array<{ sleep_date: string; sleep_minutes: number }>;
  hydrationLogs: Array<{ local_date: string; water_ml: number }>;
  workoutSessions: Array<{ local_date: string; completed_at: string | null }>;
  mealLogs: Array<{ local_date: string; status: string }>;
  dailySummaries: Array<{
    local_date: string;
    completion_pct: number;
    calories_in: number;
    protein_in: number;
  }>;
  weightLogs: Array<{ local_date: string; weight_kg: number }>;
  waistLogs: Array<{ local_date: string; value_cm: number }>;
}

export interface PeriodReportSummary {
  startDate: string;
  endDate: string;
  periodDays: number;
  totalSteps: number;
  avgSteps: number;
  daysLoggedSteps: number;
  stepsTargetPct: number;
  workoutsCompleted: number;
  workoutsTarget: number;
  avgSleepHours: number | null;
  daysLoggedSleep: number;
  avgWaterMl: number | null;
  daysLoggedWater: number;
  mealAdherencePct: number;
  mealsCompleted: number;
  mealsTracked: number;
  avgCalories: number | null;
  avgProteinG: number | null;
  avgCompletionPct: number | null;
  weightStartKg: number | null;
  weightEndKg: number | null;
  weightDeltaKg: number | null;
  waistStartCm: number | null;
  waistEndCm: number | null;
  waistDeltaCm: number | null;
  highlights: string[];
}

/**
 * Pure UTC-safe YYYY-MM-DD shift (no local DST drift).
 */
export function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function buildPeriodReport(input: PeriodReportInput): PeriodReportSummary {
  const {
    startDate,
    endDate,
    periodDays,
    dailyStepsTarget,
    workoutsPerWeekTarget,
    activityLogs,
    sleepLogs,
    hydrationLogs,
    workoutSessions,
    mealLogs,
    dailySummaries,
    weightLogs,
    waistLogs,
  } = input;

  const safeDays = Math.max(1, periodDays);

  // Steps
  const validSteps = activityLogs.filter((a) => a.steps > 0);
  const totalSteps = validSteps.reduce((sum, a) => sum + Number(a.steps || 0), 0);
  const avgSteps = validSteps.length > 0 ? Math.round(totalSteps / validSteps.length) : 0;
  const stepsTargetPct =
    dailyStepsTarget > 0 ? Math.min(200, Math.round((avgSteps / dailyStepsTarget) * 100)) : 0;

  // Workouts
  const workoutsCompleted = workoutSessions.filter((w) => Boolean(w.completed_at)).length;
  const workoutsTarget = Math.max(1, Math.round((workoutsPerWeekTarget * safeDays) / 7));

  // Sleep
  const validSleep = sleepLogs.filter((s) => s.sleep_minutes > 0);
  const avgSleepHours =
    validSleep.length > 0
      ? round1(
          validSleep.reduce((sum, s) => sum + Number(s.sleep_minutes || 0), 0) /
            validSleep.length /
            60
        )
      : null;

  // Hydration (sum per day first)
  const waterByDay = new Map<string, number>();
  for (const h of hydrationLogs) {
    if (h.water_ml <= 0) continue;
    waterByDay.set(h.local_date, (waterByDay.get(h.local_date) ?? 0) + Number(h.water_ml || 0));
  }
  const daysLoggedWater = waterByDay.size;
  const avgWaterMl =
    daysLoggedWater > 0
      ? Math.round(Array.from(waterByDay.values()).reduce((a, b) => a + b, 0) / daysLoggedWater)
      : null;

  // Meals adherence (completed + adjusted count positively; planned ignored unless resolved)
  const trackedMeals = mealLogs.filter((m) => m.status !== "planned");
  const mealsCompleted = trackedMeals.filter(
    (m) => m.status === "completed" || m.status === "adjusted"
  ).length;
  const mealAdherencePct =
    trackedMeals.length > 0 ? Math.round((mealsCompleted / trackedMeals.length) * 100) : 0;

  // Nutrition & completion summaries
  const calSummaries = dailySummaries.filter((d) => d.calories_in > 0);
  const avgCalories =
    calSummaries.length > 0
      ? Math.round(
          calSummaries.reduce((sum, d) => sum + Number(d.calories_in || 0), 0) / calSummaries.length
        )
      : null;
  const avgProteinG =
    calSummaries.length > 0
      ? round1(
          calSummaries.reduce((sum, d) => sum + Number(d.protein_in || 0), 0) / calSummaries.length
        )
      : null;
  const avgCompletionPct =
    dailySummaries.length > 0
      ? Math.round(
          dailySummaries.reduce((sum, d) => sum + Number(d.completion_pct || 0), 0) /
            dailySummaries.length
        )
      : null;

  // Weight delta (sorted ascending by date)
  const sortedWeights = [...weightLogs]
    .filter((w) => Number(w.weight_kg) > 0)
    .sort((a, b) => a.local_date.localeCompare(b.local_date));
  const weightStartKg = sortedWeights.length > 0 ? round1(Number(sortedWeights[0].weight_kg)) : null;
  const weightEndKg =
    sortedWeights.length > 0
      ? round1(Number(sortedWeights[sortedWeights.length - 1].weight_kg))
      : null;
  const weightDeltaKg =
    sortedWeights.length >= 2 && weightStartKg !== null && weightEndKg !== null
      ? round1(weightEndKg - weightStartKg)
      : null;

  // Waist delta (canonical cm)
  const sortedWaist = [...waistLogs]
    .filter((w) => Number(w.value_cm) > 0)
    .sort((a, b) => a.local_date.localeCompare(b.local_date));
  const waistStartCm = sortedWaist.length > 0 ? round1(Number(sortedWaist[0].value_cm)) : null;
  const waistEndCm =
    sortedWaist.length > 0 ? round1(Number(sortedWaist[sortedWaist.length - 1].value_cm)) : null;
  const waistDeltaCm =
    sortedWaist.length >= 2 && waistStartCm !== null && waistEndCm !== null
      ? round1(waistEndCm - waistStartCm)
      : null;

  // Calm, supportive highlights (never promotes extreme restriction or punishment)
  const highlights: string[] = [];
  if (workoutsCompleted >= workoutsTarget) {
    highlights.push(
      `Hit your training goal (${workoutsCompleted}/${workoutsTarget} workouts completed).`
    );
  } else if (workoutsCompleted > 0) {
    highlights.push(
      `Showed up for ${workoutsCompleted}/${workoutsTarget} planned sessions — consistency compounds.`
    );
  }

  if (avgSteps >= dailyStepsTarget && validSteps.length > 0) {
    highlights.push(
      `Averaged ${avgSteps.toLocaleString("en-IN")} steps/day across ${validSteps.length} tracked day(s).`
    );
  } else if (validSteps.length > 0) {
    highlights.push(
      `Logged ${totalSteps.toLocaleString("en-IN")} total steps (${stepsTargetPct}% of daily target).`
    );
  }

  if (avgSleepHours !== null) {
    if (avgSleepHours >= 7) {
      highlights.push(`Solid recovery average: ${avgSleepHours}h sleep per night.`);
    } else {
      highlights.push(
        `Sleep averaged ${avgSleepHours}h — even 30 extra minutes can boost workout recovery.`
      );
    }
  }

  if (mealAdherencePct >= 80 && trackedMeals.length >= 4) {
    highlights.push(`Strong meal consistency at ${mealAdherencePct}% adherence.`);
  }

  if (highlights.length === 0) {
    highlights.push(
      "Log a few meals, steps, or a workout this week to unlock richer trend insights."
    );
  }

  return {
    startDate,
    endDate,
    periodDays: safeDays,
    totalSteps,
    avgSteps,
    daysLoggedSteps: validSteps.length,
    stepsTargetPct,
    workoutsCompleted,
    workoutsTarget,
    avgSleepHours,
    daysLoggedSleep: validSleep.length,
    avgWaterMl,
    daysLoggedWater,
    mealAdherencePct,
    mealsCompleted,
    mealsTracked: trackedMeals.length,
    avgCalories,
    avgProteinG,
    avgCompletionPct,
    weightStartKg,
    weightEndKg,
    weightDeltaKg,
    waistStartCm,
    waistEndCm,
    waistDeltaCm,
    highlights,
  };
}
