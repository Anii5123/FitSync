import { redirect } from "next/navigation";
import {
  WorkoutsClient,
  type ExerciseDTO,
  type WorkoutPlanDTO,
  type WorkoutSessionDTO,
} from "@/components/workouts/workouts-client";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { normalizeUnitPrefs } from "@/lib/units";

export default async function WorkoutsPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        Connect Supabase in <code>.env.local</code> to use Workouts &amp; Gym-to-Home swapping.
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const [
    { data: profile },
    { data: fitness },
    { data: exercisesRaw },
    { data: plansRaw },
    { data: sessionsRaw },
  ] = await Promise.all([
    supabase.from("profiles").select("unit_prefs_json").eq("id", user.id).maybeSingle(),
    supabase.from("fitness_profiles").select("equipment_json").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("exercises")
      .select(
        "id, name, muscle_group, movement_pattern, difficulty, is_compound, instructions, exercise_equipment(equipment_type), exercise_alternatives!exercise_alternatives_exercise_id_fkey(alternative_exercise_id, rank)"
      )
      .order("name", { ascending: true }),
    supabase
      .from("workout_plans")
      .select(
        "id, name, description, workout_days(id, day_number, name, estimated_minutes, workout_exercises(id, exercise_id, sequence, target_sets, target_reps, rest_seconds))"
      )
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1),
    supabase
      .from("workout_sessions")
      .select(
        "id, workout_day_id, title, local_date, started_at, completed_at, planned_minutes, actual_minutes, was_adapted, adaptation_reason, exercise_sets(id, exercise_id, exercise_name_snapshot, movement_pattern_snapshot, set_number, reps, weight_kg, rpe)"
      )
      .eq("user_id", user.id)
      .order("started_at", { ascending: false })
      .limit(20),
  ]);

  const units = normalizeUnitPrefs(profile?.unit_prefs_json);
  const userEquipment = Array.isArray(fitness?.equipment_json)
    ? (fitness.equipment_json as string[])
    : ["bodyweight"];

  const exercises: ExerciseDTO[] = (exercisesRaw ?? []).map((e) => {
    const alts = Array.isArray(e.exercise_alternatives)
      ? [...e.exercise_alternatives].sort((a, b) => Number(a.rank) - Number(b.rank))
      : [];
    return {
      id: e.id,
      name: e.name,
      muscle_group: e.muscle_group,
      movement_pattern: e.movement_pattern,
      difficulty: e.difficulty,
      is_compound: Boolean(e.is_compound),
      instructions: e.instructions ?? "",
      equipment: Array.isArray(e.exercise_equipment)
        ? e.exercise_equipment.map((eq) => String(eq.equipment_type))
        : [],
      alternativeIds: alts.map((a) => String(a.alternative_exercise_id)),
    };
  });

  const planRaw = plansRaw?.[0] ?? null;
  const activePlan: WorkoutPlanDTO | null = planRaw
    ? {
        id: planRaw.id,
        name: planRaw.name,
        description: planRaw.description ?? "",
        days: Array.isArray(planRaw.workout_days)
          ? [...planRaw.workout_days]
              .sort((a, b) => Number(a.day_number) - Number(b.day_number))
              .map((d) => ({
                id: d.id,
                day_number: Number(d.day_number),
                name: d.name,
                estimated_minutes: Number(d.estimated_minutes),
                exercises: Array.isArray(d.workout_exercises)
                  ? [...d.workout_exercises]
                      .sort((a, b) => Number(a.sequence) - Number(b.sequence))
                      .map((we) => ({
                        id: we.id,
                        exercise_id: we.exercise_id,
                        sequence: Number(we.sequence),
                        target_sets: Number(we.target_sets),
                        target_reps: we.target_reps,
                        rest_seconds: Number(we.rest_seconds),
                      }))
                  : [],
              }))
          : [],
      }
    : null;

  const allSessions: WorkoutSessionDTO[] = (sessionsRaw ?? []).map((s) => ({
    id: s.id,
    workout_day_id: s.workout_day_id,
    title: s.title,
    local_date: s.local_date,
    started_at: s.started_at,
    completed_at: s.completed_at,
    planned_minutes: Number(s.planned_minutes),
    actual_minutes: s.actual_minutes ? Number(s.actual_minutes) : null,
    was_adapted: Boolean(s.was_adapted),
    adaptation_reason: s.adaptation_reason ?? "",
    sets: Array.isArray(s.exercise_sets)
      ? [...s.exercise_sets]
          .sort((a, b) => Number(a.set_number) - Number(b.set_number))
          .map((st) => ({
            id: st.id,
            exercise_id: st.exercise_id,
            exercise_name_snapshot: st.exercise_name_snapshot,
            movement_pattern_snapshot: st.movement_pattern_snapshot,
            set_number: Number(st.set_number),
            reps: Number(st.reps),
            weight_kg: Number(st.weight_kg),
            rpe: st.rpe !== null ? Number(st.rpe) : null,
          }))
      : [],
  }));

  const activeSession = allSessions.find((s) => s.completed_at === null) ?? null;
  const history = allSessions.filter((s) => s.completed_at !== null);

  return (
    <WorkoutsClient
      weightUnit={units.weight}
      userEquipment={userEquipment}
      exercises={exercises}
      activePlan={activePlan}
      activeSession={activeSession}
      history={history}
    />
  );
}
