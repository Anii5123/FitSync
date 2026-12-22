import { redirect } from "next/navigation";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE } from "@/lib/dates";
import { displayLengthValue, displayWeightValue, normalizeUnitPrefs } from "@/lib/units";
import type { OnboardingInput } from "@/modules/fitness/schemas";

export default async function OnboardingPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        Connect Supabase in <code>.env.local</code> to use onboarding and save your fitness
        baseline.
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const [{ data: profile }, { data: fitness }, { data: latestWeight }, { data: baseline }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, dob, gender, timezone, unit_prefs_json, onboarding_done")
        .eq("id", user.id)
        .maybeSingle(),
      supabase.from("fitness_profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("weight_logs")
        .select("weight_kg")
        .eq("user_id", user.id)
        .order("local_date", { ascending: false })
        .order("recorded_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from("fitness_baselines")
        .select("target_weight_kg, starting_weight_kg")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  const units = normalizeUnitPrefs(profile?.unit_prefs_json);
  const workHours = (fitness?.work_hours_json ?? {}) as { start?: string; end?: string };
  const sleepSchedule = (fitness?.sleep_schedule_json ?? {}) as {
    sleep?: string;
    wake?: string;
  };

  const initialValues: OnboardingInput = {
    fullName: profile?.full_name || user.email?.split("@")[0] || "",
    dob: profile?.dob ?? "",
    gender: (profile?.gender as OnboardingInput["gender"]) ?? "",
    timezone: profile?.timezone ?? DEFAULT_TIMEZONE,
    weightUnit: units.weight,
    heightUnit: units.height,
    circumferenceUnit: units.circumference,
    heightValue: fitness?.height_cm
      ? displayLengthValue(Number(fitness.height_cm), units.height)
      : 165,
    currentWeightValue: latestWeight?.weight_kg
      ? displayWeightValue(Number(latestWeight.weight_kg), units.weight)
      : baseline?.starting_weight_kg
      ? displayWeightValue(Number(baseline.starting_weight_kg), units.weight)
      : 70,
    targetWeightValue: baseline?.target_weight_kg
      ? displayWeightValue(Number(baseline.target_weight_kg), units.weight)
      : 64,
    goalType: (fitness?.goal_type as OnboardingInput["goalType"]) ?? "fat_loss",
    activityLevel: (fitness?.activity_level as OnboardingInput["activityLevel"]) ?? "moderate",
    experience: (fitness?.experience as OnboardingInput["experience"]) ?? "beginner",
    dailyStepsTarget: fitness?.daily_steps_target ?? 8000,
    workoutsPerWeek: fitness?.workouts_per_week ?? 4,
    workoutLocation: (fitness?.workout_location as OnboardingInput["workoutLocation"]) ?? "home",
    equipment: Array.isArray(fitness?.equipment_json)
      ? (fitness.equipment_json as string[])
      : ["bodyweight"],
    dietType: (fitness?.diet_type as OnboardingInput["dietType"]) ?? "mixed",
    allergies: Array.isArray(fitness?.allergies_json) ? (fitness.allergies_json as string[]) : [],
    dietNotes: fitness?.diet_notes ?? "",
    workStart: workHours.start ?? "09:30",
    workEnd: workHours.end ?? "18:30",
    sleepTime: sleepSchedule.sleep ?? "23:30",
    wakeTime: sleepSchedule.wake ?? "07:00",
    baselineLabel: "Initial Baseline",
    baselineNotes: "",
  };

  return (
    <OnboardingWizard
      initialValues={initialValues}
      isEditing={Boolean(profile?.onboarding_done)}
    />
  );
}
