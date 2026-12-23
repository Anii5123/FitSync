"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { computeDailyCompletion } from "@/modules/habits/scoring";
import { isValidDayMode, type DayMode } from "@/modules/habits/day-mode";
import { estimateDefaultTargets, sumMacros } from "@/modules/nutrition/calc";
import { resolveStepWrite } from "@/modules/activity/adapter";

export type HabitActionResult = {
  error?: string;
  success?: string;
};

const stepsSchema = z.object({
  steps: z.coerce.number().int().min(0).max(150000),
});

const sleepSchema = z.object({
  hours: z.coerce.number().min(0.5).max(20),
  qualityRating: z.coerce.number().int().min(1).max(5).optional(),
});

const waterSchema = z.object({
  waterMl: z.coerce.number().int().min(25).max(5000),
});

async function getAuthContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, timezone: DEFAULT_TIMEZONE };

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  return { supabase, user, timezone: profile?.timezone ?? DEFAULT_TIMEZONE };
}

/**
 * Recomputes and caches today's daily_summaries row in user's local timezone.
 */
async function refreshDailySummary(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  localDate: string
) {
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
  const mealsLoggedCount = (logs ?? []).filter((l) => l.status === "completed").length;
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
}

export async function logStepsAction(steps: number): Promise<HabitActionResult> {
  const parsed = stepsSchema.safeParse({ steps });
  if (!parsed.success) return { error: "Enter a valid step count (0–150,000)." };

  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const localDate = getLocalDateString(new Date(), timezone);
  const decision = resolveStepWrite({
    incomingSteps: parsed.data.steps,
    incomingSource: "manual",
  });

  const { error } = await supabase.from("activity_logs").upsert(
    {
      user_id: user.id,
      local_date: localDate,
      steps: decision.steps,
      distance_m: decision.distance_m,
      active_minutes: decision.active_minutes,
      source: decision.source,
      is_manual_override: decision.is_manual_override,
    },
    { onConflict: "user_id,local_date" }
  );

  if (error) return { error: error.message };

  await refreshDailySummary(supabase, user.id, localDate);
  revalidatePath("/dashboard");
  revalidatePath("/coach");
  return { success: `Saved ${parsed.data.steps.toLocaleString()} steps!` };
}

export async function logSleepAction(
  hours: number,
  qualityRating = 3
): Promise<HabitActionResult> {
  const parsed = sleepSchema.safeParse({ hours, qualityRating });
  if (!parsed.success) return { error: "Enter valid sleep hours (0.5–20)." };

  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const localDate = getLocalDateString(new Date(), timezone);
  const sleepMinutes = Math.round(parsed.data.hours * 60);

  const { error } = await supabase.from("sleep_logs").upsert(
    {
      user_id: user.id,
      sleep_date: localDate,
      sleep_minutes: sleepMinutes,
      quality_rating: parsed.data.qualityRating ?? 3,
    },
    { onConflict: "user_id,sleep_date" }
  );

  if (error) return { error: error.message };

  await refreshDailySummary(supabase, user.id, localDate);
  revalidatePath("/dashboard");
  revalidatePath("/coach");
  return { success: `Logged ${parsed.data.hours} hrs sleep.` };
}

export async function addWaterAction(waterMl: number): Promise<HabitActionResult> {
  const parsed = waterSchema.safeParse({ waterMl });
  if (!parsed.success) return { error: "Enter valid water amount in ml." };

  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const localDate = getLocalDateString(new Date(), timezone);

  const { error } = await supabase.from("hydration_logs").insert({
    user_id: user.id,
    local_date: localDate,
    water_ml: parsed.data.waterMl,
  });

  if (error) return { error: error.message };

  await refreshDailySummary(supabase, user.id, localDate);
  revalidatePath("/dashboard");
  return { success: `Added +${parsed.data.waterMl} ml water!` };
}

export async function resetTodayWaterAction(): Promise<HabitActionResult> {
  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const localDate = getLocalDateString(new Date(), timezone);
  await supabase
    .from("hydration_logs")
    .delete()
    .eq("user_id", user.id)
    .eq("local_date", localDate);

  await refreshDailySummary(supabase, user.id, localDate);
  revalidatePath("/dashboard");
  return { success: "Reset today's hydration log." };
}

export async function setDayModeAction(mode: DayMode): Promise<HabitActionResult> {
  if (!isValidDayMode(mode)) return { error: "Invalid day mode." };

  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const localDate = getLocalDateString(new Date(), timezone);
  const { error } = await supabase.from("daily_summaries").upsert(
    {
      user_id: user.id,
      local_date: localDate,
      day_mode: mode,
    },
    { onConflict: "user_id,local_date" }
  );

  if (error) {
    return {
      error: error.message.includes("day_mode")
        ? "Run supabase/migrations/0008_day_mode.sql in Supabase SQL Editor first."
        : error.message,
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/coach");
  return { success: `Switched Today's Mode to ${mode}.` };
}
