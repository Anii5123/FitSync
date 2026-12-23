import type { SupabaseClient } from "@supabase/supabase-js";
import { computeDailyCompletion } from "./scoring";
import { estimateDefaultTargets, sumMacros } from "@/modules/nutrition/calc";

/**
 * Recomputes and upserts `daily_summaries` for a user's local date.
 * Works with both SSR user clients and server-only admin clients (e.g. step-sync cron).
 * Non-fatal by design: callers should not fail a user's log write if summary cache fails.
 */
export async function refreshDailySummary(
  supabase: SupabaseClient,
  userId: string,
  localDate: string
): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) return;

  try {
    const [
      { data: fitness },
      { data: targetRow },
      { data: latestWeight },
      { data: logs },
      { data: activity },
      { data: sleep },
      { data: hydration },
      { count: workoutsDoneCount },
    ] = await Promise.all([
      supabase
        .from("fitness_profiles")
        .select("goal_type, daily_steps_target")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("nutrition_targets")
        .select("protein_g")
        .eq("user_id", userId)
        .lte("effective_from", localDate)
        .or(`effective_to.is.null,effective_to.gte.${localDate}`)
        .order("effective_from", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("weight_logs")
        .select("weight_kg")
        .eq("user_id", userId)
        .order("local_date", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("meal_logs")
        .select("status, meal_log_items(calories, protein_g, carbs_g, fat_g)")
        .eq("user_id", userId)
        .eq("local_date", localDate),
      supabase
        .from("activity_logs")
        .select("steps")
        .eq("user_id", userId)
        .eq("local_date", localDate)
        .maybeSingle(),
      supabase
        .from("sleep_logs")
        .select("sleep_minutes")
        .eq("user_id", userId)
        .eq("sleep_date", localDate)
        .maybeSingle(),
      supabase
        .from("hydration_logs")
        .select("water_ml")
        .eq("user_id", userId)
        .eq("local_date", localDate),
      supabase
        .from("workout_sessions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("local_date", localDate)
        .not("completed_at", "is", null),
    ]);

    const items = (logs ?? []).flatMap((l) =>
      Array.isArray(l.meal_log_items)
        ? l.meal_log_items.map((i) => ({
            calories: Number(i.calories),
            protein_g: Number(i.protein_g),
            carbs_g: Number(i.carbs_g),
            fat_g: Number(i.fat_g),
          }))
        : []
    );
    const macros = sumMacros(items);
    const mealsLoggedCount = (logs ?? []).filter(
      (l) => l.status === "completed" || l.status === "adjusted"
    ).length;
    const steps = Number(activity?.steps ?? 0);
    const sleepMinutes = Number(sleep?.sleep_minutes ?? 0);
    const waterMl = (hydration ?? []).reduce((s, h) => s + Number(h.water_ml), 0);
    const workoutDone = (workoutsDoneCount ?? 0) > 0;
    const stepsTarget = Number(fitness?.daily_steps_target ?? 8000);

    const fallback = estimateDefaultTargets(
      latestWeight ? Number(latestWeight.weight_kg) : 68,
      (fitness?.goal_type as "fat_loss" | "muscle_gain" | "recomposition" | "maintenance") ??
        "fat_loss"
    );
    const proteinTargetG = targetRow ? Number(targetRow.protein_g) : fallback.protein_g;

    const completion_pct = computeDailyCompletion({
      mealsLoggedCount,
      proteinConsumedG: macros.protein_g,
      proteinTargetG,
      stepsToday: steps,
      stepsTarget,
      waterMl,
      sleepMinutes,
      workoutDone,
    });

    await supabase.from("daily_summaries").upsert(
      {
        user_id: userId,
        local_date: localDate,
        completion_pct,
        calories_in: macros.calories,
        protein_in: macros.protein_g,
        steps,
        workout_done: workoutDone,
        sleep_minutes: sleepMinutes,
        water_ml: waterMl,
      },
      { onConflict: "user_id,local_date" }
    );
  } catch {
    // Non-fatal rollup cache update
  }
}
