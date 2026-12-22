import { redirect } from "next/navigation";
import {
  BuddiesClient,
  type BuddySharedProgressDTO,
  type FeedItemDTO,
  type PendingBuddyDTO,
} from "@/components/buddies/buddies-client";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { normalizeUnitPrefs } from "@/lib/units";
import { SHARING_OPTIONS, type SharingDataType } from "@/modules/buddies/privacy";

export default async function BuddiesPage() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        Connect Supabase in <code>.env.local</code> to use Buddy Connect.
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const [
    { data: myProfile },
    { data: buddyRows },
    { data: mySharingRows },
    { data: feedRows },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("username, full_name, unit_prefs_json")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.rpc("get_my_buddy_profiles"),
    supabase
      .from("buddy_sharing_settings")
      .select("buddy_id, data_type, is_enabled")
      .eq("user_id", user.id),
    supabase
      .from("activity_feed")
      .select("id, user_id, activity_type, summary, local_date, created_at, reactions(reaction_type, user_id)")
      .order("created_at", { ascending: false })
      .limit(25),
  ]);

  const rows = (buddyRows ?? []) as Array<{
    connection_id: string;
    buddy_id: string;
    username: string | null;
    full_name: string;
    status: string;
    direction: "sent" | "received";
  }>;

  const accepted = rows.filter((r) => r.status === "accepted");
  const pending: PendingBuddyDTO[] = rows
    .filter((r) => r.status === "pending")
    .map((r) => ({
      connection_id: r.connection_id,
      buddy_id: r.buddy_id,
      username: r.username,
      full_name: r.full_name,
      direction: r.direction,
    }));

  // Fetch privacy-filtered progress strictly through SECURITY DEFINER RPC
  const progressList = await Promise.all(
    accepted.map(async (b) => {
      const { data } = await supabase.rpc("get_buddy_shared_progress", {
        target_buddy_id: b.buddy_id,
      });

      const mySharing = {} as Record<SharingDataType, boolean>;
      for (const opt of SHARING_OPTIONS) {
        const match = (mySharingRows ?? []).find(
          (s) => s.buddy_id === b.buddy_id && s.data_type === opt.key
        );
        mySharing[opt.key] = match ? Boolean(match.is_enabled) : opt.defaultEnabled;
      }

      const payload = data as {
        shared?: BuddySharedProgressDTO["shared"];
        metrics?: BuddySharedProgressDTO["metrics"];
      } | null;

      return {
        connection_id: b.connection_id,
        buddy_id: b.buddy_id,
        username: b.username,
        full_name: b.full_name,
        shared: payload?.shared ?? {
          steps: false,
          workouts_done: false,
          workout_streak: false,
          weight: false,
          waist: false,
          calories: false,
        },
        metrics: payload?.metrics ?? {
          steps: null,
          steps_target: null,
          workouts_last_7d: null,
          active_days_14d: null,
          weight_kg: null,
          waist_cm: null,
          calories_today: null,
        },
        mySharing,
      } satisfies BuddySharedProgressDTO;
    })
  );

  // Map author names from own profile + accepted buddies
  const authorMap = new Map<string, { name: string; username: string | null }>();
  authorMap.set(user.id, {
    name: myProfile?.full_name || "You",
    username: myProfile?.username ?? null,
  });
  accepted.forEach((b) =>
    authorMap.set(b.buddy_id, { name: b.full_name || b.username || "Friend", username: b.username })
  );

  const feed: FeedItemDTO[] = (feedRows ?? []).map((f) => {
    const author = authorMap.get(f.user_id) ?? { name: "Friend", username: null };
    const reactions: FeedItemDTO["reactions"] = {};
    if (Array.isArray(f.reactions)) {
      for (const rx of f.reactions) {
        const key = String(rx.reaction_type);
        const cur = reactions[key] ?? { count: 0, mine: false };
        cur.count += 1;
        if (rx.user_id === user.id) cur.mine = true;
        reactions[key] = cur;
      }
    }
    return {
      id: f.id,
      user_id: f.user_id,
      author_name: author.name,
      author_username: author.username,
      activity_type: f.activity_type,
      summary: f.summary,
      local_date: f.local_date,
      reactions,
    };
  });

  return (
    <BuddiesClient
      myUsername={myProfile?.username ?? null}
      units={normalizeUnitPrefs(myProfile?.unit_prefs_json)}
      buddies={progressList}
      pending={pending}
      feed={feed}
    />
  );
}
