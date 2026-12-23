"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { refreshDailySummary } from "@/modules/habits/summary";
import { isValidDayMode, type DayMode } from "@/modules/habits/day-mode";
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
