import { redirect } from "next/navigation";
import {
  CoachClient,
  type CoachWorkoutDayDTO,
  type RecommendationDTO,
} from "@/components/coach/coach-client";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { isValidDayMode, type DayMode } from "@/modules/habits/day-mode";
import type { AdaptivePlannedExercise, RuleCode } from "@/modules/adaptive-engine/types";

export default async function CoachPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        Connect Supabase in <code>.env.local</code> to use the Adaptive Coach engine.
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const [{ data: profile }, { data: recsRaw }, { data: activePlan }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("recommendations")
      .select(
        "id, local_date, rule_code, trigger_summary, explanation, proposed_action_json, ai_explanation_json, status, origin, created_at"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase
      .from("workout_plans")
      .select(
        "id, workout_days(id, day_number, name, estimated_minutes, workout_exercises(sequence, target_sets, target_reps, rest_seconds, exercises(id, name, is_compound, exercise_equipment(equipment_type))))"
      )
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle(),
  ]);

  const today = getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);
  const { data: summaryToday } = await supabase
    .from("daily_summaries")
    .select("day_mode")
    .eq("user_id", user.id)
    .eq("local_date", today)
    .maybeSingle();

  const initialDayMode: DayMode = isValidDayMode(
    (summaryToday as { day_mode?: string } | null)?.day_mode
  )
    ? ((summaryToday as { day_mode: DayMode }).day_mode)
    : "normal";

  const recommendations: RecommendationDTO[] = (recsRaw ?? []).map((r) => ({
    id: r.id,
    local_date: r.local_date,
    rule_code: r.rule_code as RuleCode,
    trigger_summary: r.trigger_summary,
    explanation: r.explanation,
    proposed_action_json: (r.proposed_action_json ?? {}) as Record<string, unknown>,
    ai_explanation_json: (r as { ai_explanation_json?: { friendly?: string; tip?: string } | null })
      .ai_explanation_json ?? null,
    status: r.status as RecommendationDTO["status"],
    origin: r.origin,
    created_at: r.created_at,
  }));

  const workoutDays: CoachWorkoutDayDTO[] = Array.isArray(activePlan?.workout_days)
    ? [...activePlan.workout_days]
        .sort((a, b) => Number(a.day_number) - Number(b.day_number))
        .map((d) => ({
          id: d.id,
          name: d.name,
          estimated_minutes: Number(d.estimated_minutes),
          exercises: Array.isArray(d.workout_exercises)
            ? d.workout_exercises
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
            : [],
        }))
    : [];

  return (
    <CoachClient
      recommendations={recommendations}
      workoutDays={workoutDays}
      initialDayMode={initialDayMode}
    />
  );
}
