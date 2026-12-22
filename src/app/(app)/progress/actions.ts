"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import {
  toCanonicalLengthCm,
  toCanonicalWeightKg,
  type LengthUnit,
  type WeightUnit,
} from "@/lib/units";
import {
  measurementLogSchema,
  newBaselineSchema,
  weightLogSchema,
} from "@/modules/fitness/schemas";

export type ActionState = {
  error?: string;
  success?: string;
};

async function getUserContext() {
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

  return {
    supabase,
    user,
    timezone: profile?.timezone ?? DEFAULT_TIMEZONE,
  };
}

export async function logWeightAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = weightLogSchema.safeParse({
    value: formData.get("value"),
    unit: formData.get("unit") || "kg",
    localDate: formData.get("localDate") || undefined,
    note: formData.get("note") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid weight entry." };
  }

  const { supabase, user, timezone } = await getUserContext();
  if (!user) return { error: "Please sign in first." };

  const weightKg = toCanonicalWeightKg(parsed.data.value, parsed.data.unit);
  if (weightKg < 20 || weightKg > 350) {
    return { error: "Weight must be between 20 kg and 350 kg." };
  }

  const localDate = parsed.data.localDate ?? getLocalDateString(new Date(), timezone);

  const { error } = await supabase.from("weight_logs").insert({
    user_id: user.id,
    weight_kg: weightKg,
    local_date: localDate,
    note: parsed.data.note ?? "",
  });

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: "Weight logged!" };
}

export async function deleteWeightLogAction(id: string): Promise<ActionState> {
  const { supabase, user } = await getUserContext();
  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("weight_logs")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: "Weight log removed." };
}

export async function logMeasurementAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = measurementLogSchema.safeParse({
    measurementType: formData.get("measurementType"),
    value: formData.get("value"),
    unit: formData.get("unit") || "in",
    localDate: formData.get("localDate") || undefined,
    note: formData.get("note") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid measurement entry." };
  }

  const { supabase, user, timezone } = await getUserContext();
  if (!user) return { error: "Please sign in first." };

  const valueCm = toCanonicalLengthCm(parsed.data.value, parsed.data.unit);
  if (valueCm < 10 || valueCm > 260) {
    return { error: "Measurement must be between 10 cm and 260 cm." };
  }

  const localDate = parsed.data.localDate ?? getLocalDateString(new Date(), timezone);

  const { error } = await supabase.from("body_measurements").insert({
    user_id: user.id,
    measurement_type: parsed.data.measurementType,
    value_cm: valueCm,
    local_date: localDate,
    note: parsed.data.note ?? "",
  });

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: "Measurement logged!" };
}

export async function deleteMeasurementAction(id: string): Promise<ActionState> {
  const { supabase, user } = await getUserContext();
  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("body_measurements")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: "Measurement removed." };
}

export async function createBaselineAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = newBaselineSchema.safeParse({
    label: formData.get("label"),
    startingWeightValue: formData.get("startingWeightValue"),
    targetWeightValue: formData.get("targetWeightValue"),
    weightUnit: formData.get("weightUnit") || "kg",
    startingWaistValue: formData.get("startingWaistValue") || undefined,
    circumferenceUnit: formData.get("circumferenceUnit") || "in",
    dailyStepsTarget: formData.get("dailyStepsTarget") || 8000,
    workoutsPerWeek: formData.get("workoutsPerWeek") || 4,
    notes: formData.get("notes") || "",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid baseline details." };
  }

  const { supabase, user, timezone } = await getUserContext();
  if (!user) return { error: "Please sign in first." };

  const startingWeightKg = toCanonicalWeightKg(
    parsed.data.startingWeightValue,
    parsed.data.weightUnit
  );
  const targetWeightKg = toCanonicalWeightKg(
    parsed.data.targetWeightValue,
    parsed.data.weightUnit
  );
  const startingWaistCm = parsed.data.startingWaistValue
    ? toCanonicalLengthCm(parsed.data.startingWaistValue, parsed.data.circumferenceUnit)
    : null;

  const { data: fitnessProfile } = await supabase
    .from("fitness_profiles")
    .select("equipment_json")
    .eq("user_id", user.id)
    .maybeSingle();

  const localDate = getLocalDateString(new Date(), timezone);

  const { error } = await supabase.from("fitness_baselines").insert({
    user_id: user.id,
    label: parsed.data.label,
    start_date: localDate,
    starting_weight_kg: startingWeightKg,
    starting_waist_cm: startingWaistCm,
    target_weight_kg: targetWeightKg,
    daily_steps_target: parsed.data.dailyStepsTarget,
    workouts_per_week: parsed.data.workoutsPerWeek,
    equipment_snapshot_json: fitnessProfile?.equipment_json ?? [],
    notes: parsed.data.notes ?? "",
  });

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: "New baseline snapshot saved (previous baselines preserved)." };
}

export async function updateUnitPrefsAction(prefs: {
  weight: WeightUnit;
  height: LengthUnit;
  circumference: LengthUnit;
}): Promise<ActionState> {
  const { supabase, user } = await getUserContext();
  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("profiles")
    .update({
      unit_prefs_json: {
        weight: prefs.weight,
        height: prefs.height,
        circumference: prefs.circumference,
        water: "ml",
      },
    })
    .eq("id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  revalidatePath("/onboarding");
  return { success: "Units updated." };
}
