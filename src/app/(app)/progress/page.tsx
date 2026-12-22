import { redirect } from "next/navigation";
import { ProgressClient } from "@/components/progress/progress-client";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { normalizeUnitPrefs } from "@/lib/units";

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

  const [{ data: profile }, { data: baselines }, { data: weightLogs }, { data: measurements }] =
    await Promise.all([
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
        .limit(40),
    ]);

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const units = normalizeUnitPrefs(profile?.unit_prefs_json);
  const today = getLocalDateString(new Date(), timezone);

  return (
    <ProgressClient
      today={today}
      initialUnits={units}
      baselines={baselines ?? []}
      weightLogs={weightLogs ?? []}
      measurements={measurements ?? []}
    />
  );
}
