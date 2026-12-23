import { redirect } from "next/navigation";
import { ProgressClient } from "@/components/progress/progress-client";
import { GoalsPanel, type FitnessGoalDTO } from "@/components/progress/goals-panel";
import {
  ProgressPhotosPanel,
  type ProgressPhotoDTO,
} from "@/components/progress/progress-photos-panel";
import { LazyProgressAnalyticsCharts } from "@/components/charts/lazy-progress-analytics-charts";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { normalizeUnitPrefs } from "@/lib/units";
import { buildStrengthProgressionByPattern } from "@/modules/workouts/analytics";

export default async function ProgressPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        Connect Supabase in <code>.env.local</code> to log weight, body measurements, and baseline
        snapshots.
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const [
    { data: profile },
    { data: baselines },
    { data: weightLogs },
    { data: measurements },
    { data: photoRows },
    { data: sessionsWithSets },
    { data: goalRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("timezone, unit_prefs_json")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("fitness_baselines")
      .select(
        "id, label, start_date, starting_weight_kg, starting_waist_cm, target_weight_kg, daily_steps_target, workouts_per_week, notes"
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("weight_logs")
      .select("id, weight_kg, local_date, note")
      .eq("user_id", user.id)
      .order("local_date", { ascending: false })
      .order("recorded_at", { ascending: false })
      .limit(30),
    supabase
      .from("body_measurements")
      .select("id, measurement_type, value_cm, local_date, note")
      .eq("user_id", user.id)
      .order("local_date", { ascending: false })
      .order("measured_at", { ascending: false })
      .limit(60),
    supabase
      .from("progress_photos")
      .select("id, storage_path, pose_tag, local_date, note")
      .eq("user_id", user.id)
      .order("local_date", { ascending: false })
      .order("captured_at", { ascending: false })
      .limit(24),
    supabase
      .from("workout_sessions")
      .select("local_date, exercise_sets(movement_pattern_snapshot, reps, weight_kg)")
      .eq("user_id", user.id)
      .order("local_date", { ascending: false })
      .limit(40),
    supabase
      .from("fitness_goals")
      .select("id, goal_type, title, start_value, current_value, target_value, unit, deadline, status, notes")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
  ]);

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const units = normalizeUnitPrefs(profile?.unit_prefs_json);
  const today = getLocalDateString(new Date(), timezone);

  // Generate short-lived 5-minute signed URLs server-side only
  const photos: ProgressPhotoDTO[] = await Promise.all(
    (photoRows ?? []).map(async (p) => {
      const { data } = await supabase.storage
        .from("progress-photos")
        .createSignedUrl(p.storage_path, 300);
      return {
        id: p.id,
        pose_tag: p.pose_tag,
        local_date: p.local_date,
        note: p.note ?? "",
        signedUrl: data?.signedUrl ?? null,
      };
    })
  );

  const flatSets = (sessionsWithSets ?? []).flatMap((s) =>
    Array.isArray(s.exercise_sets)
      ? s.exercise_sets.map((st) => ({
          localDate: s.local_date,
          movementPattern: st.movement_pattern_snapshot,
          reps: Number(st.reps),
          weightKg: Number(st.weight_kg),
        }))
      : []
  );
  const strengthByPattern = buildStrengthProgressionByPattern(flatSets);

  const goals: FitnessGoalDTO[] = (goalRows ?? []).map((g) => ({
    id: g.id,
    goal_type: g.goal_type,
    title: (g as { title?: string }).title || g.goal_type.replace("_", " "),
    start_value: g.start_value !== null && g.start_value !== undefined ? Number(g.start_value) : null,
    current_value:
      g.current_value !== null && g.current_value !== undefined ? Number(g.current_value) : null,
    target_value: Number(g.target_value),
    unit: g.unit,
    deadline: g.deadline ?? null,
    status: g.status as FitnessGoalDTO["status"],
    notes: (g as { notes?: string }).notes ?? "",
  }));

  const latestWeightKg = weightLogs?.[0] ? Number(weightLogs[0].weight_kg) : null;

  return (
    <div className="space-y-6">
      <GoalsPanel goals={goals} latestWeightKg={latestWeightKg} />
      <ProgressClient
        today={today}
        initialUnits={units}
        baselines={baselines ?? []}
        weightLogs={weightLogs ?? []}
        measurements={measurements ?? []}
      />
      <LazyProgressAnalyticsCharts
        weightUnit={units.weight}
        circumferenceUnit={units.circumference}
        measurements={measurements ?? []}
        strengthByPattern={strengthByPattern}
      />
      <ProgressPhotosPanel today={today} photos={photos} />
    </div>
  );
}
