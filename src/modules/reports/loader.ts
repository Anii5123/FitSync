import type { SupabaseClient } from "@supabase/supabase-js";
import { buildPeriodReport, shiftDateString, type PeriodReportSummary } from "./aggregate";

export async function loadUserPeriodReport(params: {
  supabase: SupabaseClient;
  userId: string;
  endDate: string;
  periodDays: number;
  dailyStepsTarget: number;
  workoutsPerWeekTarget: number;
}): Promise<PeriodReportSummary> {
  const { supabase, userId, endDate, periodDays, dailyStepsTarget, workoutsPerWeekTarget } = params;
  const startDate = shiftDateString(endDate, -(Math.max(1, periodDays) - 1));

  const [
    { data: activityLogs },
    { data: sleepLogs },
    { data: hydrationLogs },
    { data: workoutSessions },
    { data: mealLogs },
    { data: dailySummaries },
    { data: weightLogs },
    { data: waistLogs },
  ] = await Promise.all([
    supabase
      .from("activity_logs")
      .select("local_date, steps")
      .eq("user_id", userId)
      .gte("local_date", startDate)
      .lte("local_date", endDate),
    supabase
      .from("sleep_logs")
      .select("sleep_date, sleep_minutes")
      .eq("user_id", userId)
      .gte("sleep_date", startDate)
      .lte("sleep_date", endDate),
    supabase
      .from("hydration_logs")
      .select("local_date, water_ml")
      .eq("user_id", userId)
      .gte("local_date", startDate)
      .lte("local_date", endDate),
    supabase
      .from("workout_sessions")
      .select("local_date, completed_at")
      .eq("user_id", userId)
      .gte("local_date", startDate)
      .lte("local_date", endDate),
    supabase
      .from("meal_logs")
      .select("local_date, status")
      .eq("user_id", userId)
      .gte("local_date", startDate)
      .lte("local_date", endDate),
    supabase
      .from("daily_summaries")
      .select("local_date, completion_pct, calories_in, protein_in")
      .eq("user_id", userId)
      .gte("local_date", startDate)
      .lte("local_date", endDate),
    supabase
      .from("weight_logs")
      .select("local_date, weight_kg")
      .eq("user_id", userId)
      .gte("local_date", startDate)
      .lte("local_date", endDate),
    supabase
      .from("body_measurements")
      .select("local_date, value_cm")
      .eq("user_id", userId)
      .eq("measurement_type", "waist")
      .gte("local_date", startDate)
      .lte("local_date", endDate),
  ]);

  return buildPeriodReport({
    startDate,
    endDate,
    periodDays,
    dailyStepsTarget,
    workoutsPerWeekTarget,
    activityLogs: activityLogs ?? [],
    sleepLogs: sleepLogs ?? [],
    hydrationLogs: hydrationLogs ?? [],
    workoutSessions: workoutSessions ?? [],
    mealLogs: mealLogs ?? [],
    dailySummaries: dailySummaries ?? [],
    weightLogs: weightLogs ?? [],
    waistLogs: waistLogs ?? [],
  });
}
