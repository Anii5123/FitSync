"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { toCanonicalWeightKg } from "@/lib/units";
import { STARTER_PLANS } from "@/modules/workouts/helpers";
import { refreshDailySummary } from "@/modules/habits/summary";
import {
  addWorkoutExerciseSchema,
  logSetSchema,
  starterPlanSchema,
} from "@/modules/workouts/schemas";

export type WorkoutActionResult = {
  error?: string;
  success?: string;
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

  return {
    supabase,
    user,
    timezone: profile?.timezone ?? DEFAULT_TIMEZONE,
  };
}

export async function createStarterPlanAction(
  template: "home_full_body_3" | "home_dumbbells_4" | "gym_upper_lower_4"
): Promise<WorkoutActionResult> {
  const parsed = starterPlanSchema.safeParse({ template });
  if (!parsed.success) return { error: "Invalid plan template." };

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const tpl = STARTER_PLANS[parsed.data.template];

  // Fetch all global exercises mapped by slug
  const { data: allExercises } = await supabase
    .from("exercises")
    .select("id, slug")
    .is("owner_id", null);

  const bySlug = new Map<string, string>();
  (allExercises ?? []).forEach((e) => {
    if (e.slug) bySlug.set(e.slug, e.id);
  });

  if (bySlug.size === 0) {
    return { error: "Run supabase/seed/002_exercises.sql in Supabase first." };
  }

  // Deactivate previous active plans
  await supabase.from("workout_plans").update({ is_active: false }).eq("user_id", user.id);

  const { data: plan, error: planErr } = await supabase
    .from("workout_plans")
    .insert({
      user_id: user.id,
      name: tpl.name,
      description: tpl.description,
      is_active: true,
    })
    .select("id")
    .single();

  if (planErr || !plan) return { error: planErr?.message ?? "Failed to create plan." };

  for (const dayTpl of tpl.days) {
    const { data: day, error: dayErr } = await supabase
      .from("workout_days")
      .insert({
        plan_id: plan.id,
        day_number: dayTpl.dayNumber,
        name: dayTpl.name,
        estimated_minutes: dayTpl.estimatedMinutes,
      })
      .select("id")
      .single();

    if (dayErr || !day) continue;

    const exRows = dayTpl.exercises
      .map((ex, idx) => {
        const exId = bySlug.get(ex.slug);
        if (!exId) return null;
        return {
          workout_day_id: day.id,
          exercise_id: exId,
          sequence: idx + 1,
          target_sets: ex.sets,
          target_reps: ex.reps,
          rest_seconds: ex.rest,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (exRows.length > 0) {
      await supabase.from("workout_exercises").insert(exRows);
    }
  }

  revalidatePath("/workouts");
  revalidatePath("/dashboard");
  return { success: `Created "${tpl.name}" plan!` };
}

export async function addWorkoutExerciseAction(input: {
  workoutDayId: string;
  exerciseId: string;
  targetSets: number;
  targetReps: string;
  restSeconds: number;
}): Promise<WorkoutActionResult> {
  const parsed = addWorkoutExerciseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid exercise." };

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { count } = await supabase
    .from("workout_exercises")
    .select("id", { count: "exact", head: true })
    .eq("workout_day_id", parsed.data.workoutDayId);

  const { error } = await supabase.from("workout_exercises").insert({
    workout_day_id: parsed.data.workoutDayId,
    exercise_id: parsed.data.exerciseId,
    sequence: (count ?? 0) + 1,
    target_sets: parsed.data.targetSets,
    target_reps: parsed.data.targetReps,
    rest_seconds: parsed.data.restSeconds,
  });

  if (error) return { error: error.message };

  revalidatePath("/workouts");
  return { success: "Exercise added to workout day." };
}

export async function deleteWorkoutExerciseAction(id: string): Promise<WorkoutActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase.from("workout_exercises").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/workouts");
  return { success: "Exercise removed." };
}

export async function startWorkoutSessionAction(input: {
  workoutDayId?: string | null;
  title: string;
  plannedMinutes?: number;
  wasAdapted?: boolean;
  adaptationReason?: string;
}): Promise<WorkoutActionResult> {
  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const localDate = getLocalDateString(new Date(), timezone);

  const { data: session, error } = await supabase
    .from("workout_sessions")
    .insert({
      user_id: user.id,
      workout_day_id: input.workoutDayId ?? null,
      title: input.title,
      local_date: localDate,
      planned_minutes: input.plannedMinutes ?? 45,
      was_adapted: Boolean(input.wasAdapted),
      adaptation_reason: input.adaptationReason ?? "",
    })
    .select("id")
    .single();

  if (error || !session) return { error: error?.message ?? "Could not start workout." };

  revalidatePath("/workouts");
  return { success: `Started "${input.title}"`, sessionId: session.id };
}

export async function logExerciseSetAction(input: {
  sessionId: string;
  exerciseId?: string | null;
  exerciseName: string;
  movementPattern: string;
  setNumber: number;
  reps: number;
  weightValue: number;
  weightUnit: "kg" | "lb";
  rpe?: number | string | null;
}): Promise<WorkoutActionResult> {
  const parsed = logSetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid set entry." };

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const weightKg = toCanonicalWeightKg(parsed.data.weightValue, parsed.data.weightUnit);

  const { error } = await supabase.from("exercise_sets").insert({
    session_id: parsed.data.sessionId,
    exercise_id: parsed.data.exerciseId ?? null,
    exercise_name_snapshot: parsed.data.exerciseName,
    movement_pattern_snapshot: parsed.data.movementPattern,
    set_number: parsed.data.setNumber,
    reps: parsed.data.reps,
    weight_kg: weightKg,
    rpe: parsed.data.rpe ?? null,
  });

  if (error) return { error: error.message };

  revalidatePath("/workouts");
  return { success: `Logged set ${parsed.data.setNumber}` };
}

export async function deleteExerciseSetAction(setId: string): Promise<WorkoutActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase.from("exercise_sets").delete().eq("id", setId);
  if (error) return { error: error.message };

  revalidatePath("/workouts");
  return { success: "Set removed." };
}

export async function completeWorkoutSessionAction(
  sessionId: string,
  startedAtIso: string,
  notes = ""
): Promise<WorkoutActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const now = new Date();
  const startedMs = Date.parse(startedAtIso);
  const actualMinutes = Number.isFinite(startedMs)
    ? Math.max(1, Math.round((now.getTime() - startedMs) / 60000))
    : 30;

  const { data: updated, error } = await supabase
    .from("workout_sessions")
    .update({
      completed_at: now.toISOString(),
      actual_minutes: actualMinutes,
      notes,
    })
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .select("local_date")
    .maybeSingle();

  if (error) return { error: error.message };

  if (updated?.local_date) {
    await refreshDailySummary(supabase, user.id, updated.local_date);
  }
  revalidatePath("/workouts");
  revalidatePath("/dashboard");
  return { success: `Workout completed in ${actualMinutes} min! Great job.` };
}
