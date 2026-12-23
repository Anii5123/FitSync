import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();
  const uid = user.id;

  const [
    profile,
    fitnessProfile,
    baselines,
    weightLogs,
    bodyMeasurements,
    fitnessGoals,
    nutritionTargets,
    mealPlans,
    savedMeals,
    mealLogs,
    workoutPlans,
    workoutSessions,
    activityLogs,
    sleepLogs,
    hydrationLogs,
    dailySummaries,
    recommendations,
    progressPhotos,
    buddyConnections,
    buddySharing,
    activityFeed,
    reactions,
    groupMemberships,
    challengeParticipants,
    aiUsageLogs,
    digestLogs,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
    supabase.from("fitness_profiles").select("*").eq("user_id", uid).maybeSingle(),
    supabase.from("fitness_baselines").select("*").eq("user_id", uid).order("start_date", { ascending: true }),
    supabase.from("weight_logs").select("*").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("body_measurements").select("*").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("fitness_goals").select("*").eq("user_id", uid),
    supabase.from("nutrition_targets").select("*").eq("user_id", uid).order("effective_from", { ascending: true }),
    supabase.from("meal_plans").select("*").eq("user_id", uid),
    supabase.from("saved_meals").select("*").eq("user_id", uid),
    supabase.from("meal_logs").select("*, meal_log_items(*)").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("workout_plans").select("*").eq("user_id", uid),
    supabase.from("workout_sessions").select("*, exercise_sets(*)").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("activity_logs").select("*").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("sleep_logs").select("*").eq("user_id", uid).order("sleep_date", { ascending: true }),
    supabase.from("hydration_logs").select("*").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("daily_summaries").select("*").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("recommendations").select("*, recommendation_actions(*)").eq("user_id", uid).order("created_at", { ascending: true }),
    supabase.from("progress_photos").select("id, pose_tag, local_date, note, is_private, captured_at").eq("user_id", uid).order("local_date", { ascending: true }),
    supabase.from("buddy_connections").select("*").or(`requester_id.eq.${uid},receiver_id.eq.${uid}`),
    supabase.from("buddy_sharing_settings").select("*").eq("user_id", uid),
    supabase.from("activity_feed").select("*").eq("user_id", uid).order("created_at", { ascending: true }),
    supabase.from("reactions").select("*").eq("user_id", uid),
    supabase.from("group_members").select("*, groups(name, description, created_at)").eq("user_id", uid),
    supabase.from("challenge_participants").select("*, challenges(title, challenge_type, target_value, unit, start_date, end_date)").eq("user_id", uid),
    supabase.from("ai_usage_logs").select("local_date, endpoint, tokens_used, success, created_at").eq("user_id", uid),
    supabase.from("digest_logs").select("week_start, week_end, status, sent_at").eq("user_id", uid),
  ]);

  const warnings: string[] = [];
  const check = (name: string, res: { error: { message: string } | null }) => {
    if (res.error) warnings.push(`${name}: ${res.error.message}`);
  };

  check("profile", profile);
  check("fitness_profile", fitnessProfile);
  check("fitness_baselines", baselines);
  check("weight_logs", weightLogs);
  check("body_measurements", bodyMeasurements);
  check("fitness_goals", fitnessGoals);
  check("nutrition_targets", nutritionTargets);
  check("meal_plans", mealPlans);
  check("saved_meals", savedMeals);
  check("meal_logs", mealLogs);
  check("workout_plans", workoutPlans);
  check("workout_sessions", workoutSessions);
  check("activity_logs", activityLogs);
  check("sleep_logs", sleepLogs);
  check("hydration_logs", hydrationLogs);
  check("daily_summaries", dailySummaries);
  check("recommendations", recommendations);
  check("progress_photos", progressPhotos);
  check("buddy_connections", buddyConnections);
  check("buddy_sharing_settings", buddySharing);
  check("activity_feed", activityFeed);
  check("reactions", reactions);
  check("group_members", groupMemberships);
  check("challenge_participants", challengeParticipants);
  check("ai_usage_logs", aiUsageLogs);
  check("digest_logs", digestLogs);

  const dateStamp = getLocalDateString(
    new Date(),
    profile.data?.timezone ?? DEFAULT_TIMEZONE
  );

  const exportPayload = {
    schema_version: "1.1",
    exported_at: new Date().toISOString(),
    account: {
      id: uid,
      email: user.email ?? null,
    },
    ...(warnings.length > 0 ? { _warnings: warnings } : {}),
    profile: profile.data ?? null,
    fitness_profile: fitnessProfile.data ?? null,
    fitness_baselines: baselines.data ?? [],
    weight_logs: weightLogs.data ?? [],
    body_measurements: bodyMeasurements.data ?? [],
    fitness_goals: fitnessGoals.data ?? [],
    nutrition_targets: nutritionTargets.data ?? [],
    meal_plans: mealPlans.data ?? [],
    saved_meals: savedMeals.data ?? [],
    meal_logs: mealLogs.data ?? [],
    workout_plans: workoutPlans.data ?? [],
    workout_sessions: workoutSessions.data ?? [],
    activity_logs: activityLogs.data ?? [],
    sleep_logs: sleepLogs.data ?? [],
    hydration_logs: hydrationLogs.data ?? [],
    daily_summaries: dailySummaries.data ?? [],
    recommendations: recommendations.data ?? [],
    progress_photos_metadata: progressPhotos.data ?? [],
    buddy_connections: buddyConnections.data ?? [],
    buddy_sharing_settings: buddySharing.data ?? [],
    activity_feed: activityFeed.data ?? [],
    reactions: reactions.data ?? [],
    groups: groupMemberships.data ?? [],
    challenges: challengeParticipants.data ?? [],
    ai_usage_logs: aiUsageLogs.data ?? [],
    digest_logs: digestLogs.data ?? [],
  };

  return new NextResponse(JSON.stringify(exportPayload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="fitsync-export-${dateStamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
