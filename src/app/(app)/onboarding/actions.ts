"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getLocalDateString } from "@/lib/dates";
import { toCanonicalLengthCm, toCanonicalWeightKg } from "@/lib/units";
import { onboardingSchema, type OnboardingInput } from "@/modules/fitness/schemas";

export type OnboardingActionResult = {
  error?: string;
  success?: boolean;
};

export async function completeOnboardingAction(
  input: OnboardingInput
): Promise<OnboardingActionResult> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check all onboarding fields." };
  }

  const data = parsed.data;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Your session expired. Please sign in again." };
  }

  const heightCm = toCanonicalLengthCm(data.heightValue, data.heightUnit);
  const currentWeightKg = toCanonicalWeightKg(data.currentWeightValue, data.weightUnit);
  const targetWeightKg = toCanonicalWeightKg(data.targetWeightValue, data.weightUnit);
  const waistCm = data.waistValue
    ? toCanonicalLengthCm(data.waistValue, data.circumferenceUnit)
    : null;
  const localDate = getLocalDateString(new Date(), data.timezone);

  // Sanity bounds matching DB check constraints
  if (heightCm < 80 || heightCm > 260) {
    return { error: "Height must be between 80 cm and 260 cm." };
  }
  if (currentWeightKg < 20 || currentWeightKg > 350 || targetWeightKg < 20 || targetWeightKg > 350) {
    return { error: "Weight must be between 20 kg and 350 kg." };
  }

  // 1. Update user profile & mark onboarding complete
  const { error: profileError } = await supabase
    .from("profiles")
    .update({
      full_name: data.fullName,
      dob: data.dob ? data.dob : null,
      gender: data.gender ? data.gender : null,
      timezone: data.timezone,
      unit_prefs_json: {
        weight: data.weightUnit,
        height: data.heightUnit,
        circumference: data.circumferenceUnit,
        water: "ml",
      },
      onboarding_done: true,
    })
    .eq("id", user.id);

  if (profileError) {
    return { error: `Failed to save profile: ${profileError.message}` };
  }

  // 2. Upsert fitness profile
  const { error: fitnessError } = await supabase.from("fitness_profiles").upsert(
    {
      user_id: user.id,
      height_cm: heightCm,
      goal_type: data.goalType,
      activity_level: data.activityLevel,
      experience: data.experience,
      workout_location: data.workoutLocation,
      equipment_json: data.equipment.length > 0 ? data.equipment : ["bodyweight"],
      diet_type: data.dietType,
      allergies_json: data.allergies,
      diet_notes: data.dietNotes ?? "",
      work_hours_json: { start: data.workStart, end: data.workEnd },
      sleep_schedule_json: { sleep: data.sleepTime, wake: data.wakeTime },
      daily_steps_target: data.dailyStepsTarget,
      workouts_per_week: data.workoutsPerWeek,
    },
    { onConflict: "user_id" }
  );

  if (fitnessError) {
    return { error: `Failed to save fitness preferences: ${fitnessError.message}` };
  }

  // 3. Create immutable baseline snapshot (only on first onboarding OR explicitly labeled snapshot)
  const { count: existingBaselines } = await supabase
    .from("fitness_baselines")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (!existingBaselines || existingBaselines === 0) {
    const { error: baselineError } = await supabase.from("fitness_baselines").insert({
      user_id: user.id,
      label: data.baselineLabel || "Initial Baseline",
      start_date: localDate,
      starting_weight_kg: currentWeightKg,
      starting_waist_cm: waistCm,
      target_weight_kg: targetWeightKg,
      daily_steps_target: data.dailyStepsTarget,
      workouts_per_week: data.workoutsPerWeek,
      equipment_snapshot_json: data.equipment.length > 0 ? data.equipment : ["bodyweight"],
      notes: data.baselineNotes ?? "",
    });

    if (baselineError) {
      return { error: `Failed to save baseline: ${baselineError.message}` };
    }

    // Seed initial weight log
    await supabase.from("weight_logs").insert({
      user_id: user.id,
      weight_kg: currentWeightKg,
      local_date: localDate,
      note: "Starting baseline weight",
    });

    // Seed optional initial body measurements
    const initialMeasurements: Array<{ type: string; value?: number }> = [
      { type: "waist", value: data.waistValue },
      { type: "chest", value: data.chestValue },
      { type: "hips", value: data.hipsValue },
      { type: "biceps", value: data.bicepsValue },
      { type: "neck", value: data.neckValue },
    ];

    const rows = initialMeasurements
      .filter((m): m is { type: string; value: number } => typeof m.value === "number" && m.value > 0)
      .map((m) => ({
        user_id: user.id,
        measurement_type: m.type,
        value_cm: toCanonicalLengthCm(m.value, data.circumferenceUnit),
        local_date: localDate,
        note: "Starting baseline measurement",
      }));

    if (rows.length > 0) {
      await supabase.from("body_measurements").insert(rows);
    }

    // Seed primary target weight goal
    await supabase.from("fitness_goals").insert({
      user_id: user.id,
      goal_type: "target_weight",
      target_value: targetWeightKg,
      unit: "kg",
      status: "active",
    });
  }

  revalidatePath("/dashboard");
  revalidatePath("/progress");
  revalidatePath("/onboarding");

  return { success: true };
}
