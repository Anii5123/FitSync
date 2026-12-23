"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, getLocalDateString, getLocalHour } from "@/lib/dates";
import {
  buildMissedMealGuidance,
  compressWorkoutPlan,
  evaluateAdaptiveRules,
} from "@/modules/adaptive-engine/rules";
import type {
  AdaptiveMealState,
  AdaptivePlannedExercise,
} from "@/modules/adaptive-engine/types";
import { estimateDefaultTargets, sumMacros } from "@/modules/nutrition/calc";

export type CoachActionResult = {
  error?: string;
  success?: string;
  createdCount?: number;
  sessionId?: string;
};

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

export async function evaluateTodayRecommendationsAction(): Promise<CoachActionResult> {
  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const now = new Date();
  const localDate = getLocalDateString(now, timezone);
  const localHour = getLocalHour(now, timezone);

  const [
    { data: fitness },
    { data: targetRow },
    { data: logsRaw },
    { data: weightsRaw },
    { data: existingRecs },
    { data: activePlan },
    { data: activityRow },
    { data: sleepRow },
    { data: ruleSettings },
  ] = await Promise.all([
    supabase
      .from("fitness_profiles")
      .select("goal_type, diet_type, allergies_json, equipment_json, daily_steps_target")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("nutrition_targets")
      .select("protein_g")
      .eq("user_id", user.id)
      .lte("effective_from", localDate)
      .or(`effective_to.is.null,effective_to.gte.${localDate}`)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("meal_logs")
      .select("meal_type, status, meal_log_items(calories, protein_g, carbs_g, fat_g)")
      .eq("user_id", user.id)
      .eq("local_date", localDate),
    supabase
      .from("weight_logs")
      .select("local_date, weight_kg")
      .eq("user_id", user.id)
      .order("local_date", { ascending: false })
      .limit(20),
    supabase
      .from("recommendations")
      .select("rule_code, status")
      .eq("user_id", user.id)
      .eq("local_date", localDate),
    supabase
      .from("workout_plans")
      .select(
        "id, workout_days(id, name, estimated_minutes, workout_exercises(target_sets, target_reps, rest_seconds, exercises(id, name, is_compound, exercise_equipment(equipment_type))))"
      )
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("activity_logs")
      .select("steps")
      .eq("user_id", user.id)
      .eq("local_date", localDate)
      .maybeSingle(),
    supabase
      .from("sleep_logs")
      .select("sleep_minutes")
      .eq("user_id", user.id)
      .eq("sleep_date", localDate)
      .maybeSingle(),
    supabase.from("adaptive_rule_settings").select("rule_code, enabled"),
  ]);

  const meals: AdaptiveMealState[] = (logsRaw ?? []).map((l) => ({
    mealType: l.meal_type as AdaptiveMealState["mealType"],
    status: l.status as AdaptiveMealState["status"],
  }));

  const allItems = (logsRaw ?? []).flatMap((l) =>
    Array.isArray(l.meal_log_items)
      ? l.meal_log_items.map((i) => ({
          calories: Number(i.calories),
          protein_g: Number(i.protein_g),
          carbs_g: Number(i.carbs_g),
          fat_g: Number(i.fat_g),
        }))
      : []
  );
  const macros = sumMacros(allItems);

  const latestWeightKg = weightsRaw?.[0] ? Number(weightsRaw[0].weight_kg) : 68;
  const fallbackTargets = estimateDefaultTargets(
    latestWeightKg,
    (fitness?.goal_type as "fat_loss" | "muscle_gain" | "recomposition" | "maintenance") ??
      "fat_loss"
  );
  const proteinTargetG = targetRow ? Number(targetRow.protein_g) : fallbackTargets.protein_g;

  // Flatten first workout day for equipment-swap check
  const firstDay = Array.isArray(activePlan?.workout_days)
    ? activePlan.workout_days[0]
    : null;
  const plannedExercises: AdaptivePlannedExercise[] = Array.isArray(firstDay?.workout_exercises)
    ? firstDay.workout_exercises
        .map((we) => {
          const ex = Array.isArray(we.exercises) ? we.exercises[0] : we.exercises;
          if (!ex) return null;
          return {
            exerciseId: ex.id,
            name: ex.name,
            isCompound: Boolean(ex.is_compound),
            targetSets: Number(we.target_sets),
            targetReps: we.target_reps,
            restSeconds: Number(we.rest_seconds),
            equipment: Array.isArray(ex.exercise_equipment)
              ? ex.exercise_equipment.map((eq) => String(eq.equipment_type))
              : [],
          };
        })
        .filter((x): x is AdaptivePlannedExercise => x !== null)
    : [];

  const recs = evaluateAdaptiveRules({
    localDate,
    localHour,
    dietType:
      (fitness?.diet_type as "vegetarian" | "eggetarian" | "non_vegetarian" | "mixed") ?? "mixed",
    allergies: Array.isArray(fitness?.allergies_json) ? (fitness.allergies_json as string[]) : [],
    availableEquipment: Array.isArray(fitness?.equipment_json)
      ? (fitness.equipment_json as string[])
      : ["bodyweight"],
    meals,
    proteinConsumedG: macros.protein_g,
    proteinTargetG,
    stepsToday: activityRow ? Number(activityRow.steps) : null,
    stepsTarget: fitness?.daily_steps_target ?? 8000,
    lastSleepMinutes: sleepRow ? Number(sleepRow.sleep_minutes) : null,
    weightLogs: (weightsRaw ?? []).map((w) => ({
      localDate: w.local_date,
      weightKg: Number(w.weight_kg),
    })),
    plannedWorkoutExercises: plannedExercises,
    plannedWorkoutMinutes: firstDay ? Number(firstDay.estimated_minutes) : undefined,
  });

  const disabledRules = new Set(
    (ruleSettings ?? [])
      .filter((rs) => rs.enabled === false)
      .map((rs) => String(rs.rule_code))
  );

  const existingCodesToday = new Set((existingRecs ?? []).map((r) => r.rule_code));
  const fresh = recs.filter(
    (r) => !existingCodesToday.has(r.ruleCode) && !disabledRules.has(r.ruleCode)
  );

  if (fresh.length === 0) {
    revalidatePath("/coach");
    return {
      success:
        recs.length > 0
          ? "You're already caught up — all active recommendations for today are listed."
          : "Everything looks balanced today! No new adjustments needed right now.",
      createdCount: 0,
    };
  }

  const { error } = await supabase.from("recommendations").insert(
    fresh.map((r) => ({
      user_id: user.id,
      local_date: localDate,
      rule_code: r.ruleCode,
      trigger_summary: r.triggerSummary,
      explanation: r.explanation,
      proposed_action_json: r.proposedAction,
      status: "pending",
      origin: "rule",
    }))
  );

  if (error) return { error: error.message };

  revalidatePath("/coach");
  revalidatePath("/dashboard");
  return {
    success: `Generated ${fresh.length} adaptive suggestion(s) for today.`,
    createdCount: fresh.length,
  };
}

export async function respondToRecommendationAction(
  recommendationId: string,
  decision: "accepted" | "dismissed"
): Promise<CoachActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { data: rec } = await supabase
    .from("recommendations")
    .select("id, rule_code, proposed_action_json, local_date")
    .eq("id", recommendationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!rec) return { error: "Recommendation not found." };

  const { error: updErr } = await supabase
    .from("recommendations")
    .update({ status: decision, resolved_at: new Date().toISOString() })
    .eq("id", rec.id)
    .eq("user_id", user.id);

  if (updErr) return { error: updErr.message };

  await supabase.from("recommendation_actions").insert({
    recommendation_id: rec.id,
    user_id: user.id,
    action_taken: decision,
    applied_diff_json: rec.proposed_action_json ?? {},
  });

  // Safe side effect: mark missed meal as 'adjusted' when accepted (no calorie doubling!)
  if (decision === "accepted" && rec.rule_code === "MISSED_MEAL") {
    const action = (rec.proposed_action_json ?? {}) as { mealType?: string };
    if (action.mealType) {
      await supabase
        .from("meal_logs")
        .update({ status: "adjusted" })
        .eq("user_id", user.id)
        .eq("local_date", rec.local_date)
        .eq("meal_type", action.mealType);
      revalidatePath("/nutrition");
    }
  }

  revalidatePath("/coach");
  revalidatePath("/dashboard");
  return {
    success:
      decision === "accepted"
        ? "Recommendation accepted and logged to your history."
        : "Recommendation dismissed.",
  };
}

export async function logMissedMealAdaptationAction(
  mealType: "breakfast" | "lunch" | "snack" | "dinner",
  mode: "skipped" | "delayed"
): Promise<CoachActionResult> {
  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const localDate = getLocalDateString(new Date(), timezone);
  const guidance = buildMissedMealGuidance(mealType, mode);

  // Upsert meal status
  const { error: mealErr } = await supabase.from("meal_logs").upsert(
    {
      user_id: user.id,
      local_date: localDate,
      meal_type: mealType,
      status: mode,
      source: "manual",
    },
    { onConflict: "user_id,local_date,meal_type" }
  );

  if (mealErr) return { error: mealErr.message };

  // Record recommendation card
  const { error } = await supabase.from("recommendations").insert({
    user_id: user.id,
    local_date: localDate,
    rule_code: "MISSED_MEAL",
    trigger_summary: `${mealType} marked ${mode}`,
    explanation: `Keeping remaining meals balanced — no doubling portions or skipping dinner to compensate.`,
    proposed_action_json: { mealType, mode, guidance },
    status: "pending",
    origin: "rule",
  });

  if (error) return { error: error.message };

  revalidatePath("/coach");
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: `Created safe adjustment plan for ${mode} ${mealType}.` };
}

export async function startAdaptedShortWorkoutAction(
  workoutDayId: string,
  targetMinutes: number
): Promise<CoachActionResult> {
  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { data: day } = await supabase
    .from("workout_days")
    .select(
      "id, name, estimated_minutes, workout_exercises(target_sets, target_reps, rest_seconds, exercises(id, name, is_compound, exercise_equipment(equipment_type)))"
    )
    .eq("id", workoutDayId)
    .maybeSingle();

  if (!day) return { error: "Workout day not found." };

  const exList: AdaptivePlannedExercise[] = Array.isArray(day.workout_exercises)
    ? day.workout_exercises
        .map((we) => {
          const ex = Array.isArray(we.exercises) ? we.exercises[0] : we.exercises;
          if (!ex) return null;
          return {
            exerciseId: ex.id,
            name: ex.name,
            isCompound: Boolean(ex.is_compound),
            targetSets: Number(we.target_sets),
            targetReps: we.target_reps,
            restSeconds: Number(we.rest_seconds),
            equipment: Array.isArray(ex.exercise_equipment)
              ? ex.exercise_equipment.map((eq) => String(eq.equipment_type))
              : [],
          };
        })
        .filter((x): x is AdaptivePlannedExercise => x !== null)
    : [];

  const compressed = compressWorkoutPlan(
    exList,
    Number(day.estimated_minutes),
    targetMinutes
  );
  const localDate = getLocalDateString(new Date(), timezone);

  const { data: session, error: sessErr } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      workout_day_id: day.id,
      title: `${day.name} (${targetMinutes} min Adapted)`,
      local_date: localDate,
      planned_minutes: targetMinutes,
      was_adapted: true,
      adaptation_reason: compressed.summary,
    })
    .select("id")
    .single();

  if (sessErr || !session) return { error: sessErr?.message ?? "Failed to start adapted session." };

  await supabase.from("recommendations").insert({
    user_id: user.id,
    local_date: localDate,
    rule_code: "SHORT_WORKOUT",
    trigger_summary: `${day.estimated_minutes} min → ${targetMinutes} min session`,
    explanation: compressed.summary,
    proposed_action_json: { compressed },
    status: "accepted",
    origin: "rule",
    resolved_at: new Date().toISOString(),
  });

  revalidatePath("/coach");
  revalidatePath("/workouts");
  revalidatePath("/dashboard");
  return {
    success: `Started adapted ${targetMinutes}-min session! Open Workouts to log sets.`,
    sessionId: session.id,
  };
}
