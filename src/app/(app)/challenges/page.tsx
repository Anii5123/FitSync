import { redirect } from "next/navigation";
import {
  ChallengesClient,
  type ChallengeDTO,
  type GroupDTO,
  type LeaderboardRowDTO,
} from "@/components/challenges/challenges-client";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { computeConsistencyStreak } from "@/modules/habits/scoring";
import { computeBadges, type ChallengeUnit } from "@/modules/challenges/templates";

export default async function ChallengesPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        Connect Supabase in <code>.env.local</code> to use Groups &amp; Challenges.
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const [
    { data: profile },
    { data: memberRows },
    { data: challengeRows },
    { data: participantRows },
    { count: workoutsCompleted },
    { data: activityRows },
    { data: summaryRows },
    { count: buddyCount },
  ] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("group_members")
      .select("role, groups(id, name, description, invite_code)")
      .eq("user_id", user.id),
    supabase
      .from("challenges")
      .select("id, group_id, title, description, target_value, unit, start_date, end_date")
      .order("created_at", { ascending: false })
      .limit(25),
    supabase.from("challenge_participants").select("challenge_id").eq("user_id", user.id),
    supabase
      .from("workout_sessions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .not("completed_at", "is", null),
    supabase
      .from("activity_logs")
      .select("steps")
      .eq("user_id", user.id)
      .order("steps", { ascending: false })
      .limit(1),
    supabase
      .from("daily_summaries")
      .select("local_date, completion_pct")
      .eq("user_id", user.id)
      .order("local_date", { ascending: false })
      .limit(60),
    supabase
      .from("buddy_connections")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted"),
  ]);

  const groups: GroupDTO[] = (memberRows ?? [])
    .map((m) => {
      const g = Array.isArray(m.groups) ? m.groups[0] : m.groups;
      if (!g) return null;
      return {
        id: g.id,
        name: g.name,
        description: g.description ?? "",
        invite_code: g.invite_code,
        role: m.role,
      };
    })
    .filter((x): x is GroupDTO => x !== null);

  const groupNameMap = new Map(groups.map((g) => [g.id, g.name]));
  const joinedSet = new Set((participantRows ?? []).map((p) => p.challenge_id));

  let completedChallengesCount = 0;

  const challenges: ChallengeDTO[] = await Promise.all(
    (challengeRows ?? []).map(async (c) => {
      const { data: lbRaw } = await supabase.rpc("get_challenge_leaderboard", {
        target_challenge_id: c.id,
      });
      const leaderboard = (lbRaw ?? []) as LeaderboardRowDTO[];
      if (leaderboard.some((l) => l.user_id === user.id && l.completed)) {
        completedChallengesCount += 1;
      }

      return {
        id: c.id,
        group_id: c.group_id,
        group_name: c.group_id ? groupNameMap.get(c.group_id) ?? "Private Group" : null,
        title: c.title,
        description: c.description ?? "",
        target_value: Number(c.target_value),
        unit: c.unit as ChallengeUnit,
        start_date: c.start_date,
        end_date: c.end_date,
        joined: joinedSet.has(c.id),
        leaderboard,
      };
    })
  );

  const today = getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);
  const streakDays = computeConsistencyStreak(
    (summaryRows ?? []).map((s) => ({
      localDate: s.local_date,
      score: Number(s.completion_pct),
    })),
    today
  );

  const badges = computeBadges({
    workoutsCompleted: workoutsCompleted ?? 0,
    maxStepsDay: Number(activityRows?.[0]?.steps ?? 0),
    streakDays,
    acceptedBuddies: buddyCount ?? 0,
    challengesCompleted: completedChallengesCount,
  });

  return (
    <ChallengesClient
      currentUserId={user.id}
      groups={groups}
      challenges={challenges}
      badges={badges}
    />
  );
}
