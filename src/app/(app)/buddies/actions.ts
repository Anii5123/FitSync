"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { getPublicEnv } from "@/lib/env";
import { isSmtpConfigured, sendMail } from "@/modules/mailer";
import {
  isValidSharingDataType,
  REACTION_TYPES,
  type ReactionType,
} from "@/modules/buddies/privacy";

export type BuddyActionResult = {
  error?: string;
  success?: string;
};

export interface SearchedBuddy {
  id: string;
  username: string;
  full_name: string;
}

const inviteEmailSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  note: z.string().max(180).optional().default(""),
});

export async function searchBuddiesAction(
  query: string
): Promise<{ results: SearchedBuddy[]; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { results: [], error: "Please sign in first." };

  const clean = query.trim();
  if (clean.length < 2) return { results: [] };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_buddies", { query_text: clean });

  if (error) return { results: [], error: error.message };
  return { results: (data ?? []) as SearchedBuddy[] };
}

export async function sendBuddyRequestAction(receiverId: string): Promise<BuddyActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };
  if (receiverId === user.id) return { error: "You cannot add yourself." };

  const supabase = await createClient();
  const { error } = await supabase.from("buddy_connections").insert({
    requester_id: user.id,
    receiver_id: receiverId,
    status: "pending",
  });

  if (error) {
    if (error.message.includes("duplicate") || error.message.includes("unique")) {
      return { error: "A connection or request already exists with this user." };
    }
    return { error: error.message };
  }

  revalidatePath("/buddies");
  return { success: "Buddy request sent!" };
}

export async function respondBuddyRequestAction(
  connectionId: string,
  action: "accept" | "reject" | "block"
): Promise<BuddyActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();

  if (action === "reject") {
    const { data: deleted, error } = await supabase
      .from("buddy_connections")
      .delete()
      .eq("id", connectionId)
      .eq("status", "pending")
      .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .select("id")
      .maybeSingle();
    if (error) return { error: error.message };
    if (!deleted) return { error: "Pending request not found or already handled." };
    revalidatePath("/buddies");
    return { success: "Request declined." };
  }

  if (action === "accept") {
    // Only the recipient (receiver_id) may accept a pending buddy request.
    const { data: accepted, error } = await supabase
      .from("buddy_connections")
      .update({ status: "accepted" })
      .eq("id", connectionId)
      .eq("receiver_id", user.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle();
    if (error) return { error: error.message };
    if (!accepted) {
      return { error: "Only the recipient can accept a pending buddy request." };
    }
  } else {
    const { data: blocked, error } = await supabase
      .from("buddy_connections")
      .update({ status: "blocked" })
      .eq("id", connectionId)
      .or(`requester_id.eq.${user.id},receiver_id.eq.${user.id}`)
      .select("id")
      .maybeSingle();
    if (error) return { error: error.message };
    if (!blocked) return { error: "Connection not found." };
  }

  if (action === "accept") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, timezone")
      .eq("id", user.id)
      .maybeSingle();

    const localDate = getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);
    await supabase.from("activity_feed").insert({
      user_id: user.id,
      activity_type: "buddy_joined",
      summary: `${profile?.full_name || "A friend"} joined your FitSync circle!`,
      local_date: localDate,
    });
  }

  revalidatePath("/buddies");
  return {
    success:
      action === "accept"
        ? "Buddy added! Weight, waist, calories & photos remain private by default."
        : "User blocked.",
  };
}

export async function removeBuddyAction(
  connectionId: string,
  buddyId: string
): Promise<BuddyActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();

  await supabase
    .from("buddy_sharing_settings")
    .delete()
    .eq("user_id", user.id)
    .eq("buddy_id", buddyId);

  const { error } = await supabase
    .from("buddy_connections")
    .delete()
    .eq("id", connectionId);

  if (error) return { error: error.message };

  revalidatePath("/buddies");
  return { success: "Buddy removed." };
}

export async function toggleSharingSettingAction(
  buddyId: string,
  dataType: string,
  isEnabled: boolean
): Promise<BuddyActionResult> {
  if (!isValidSharingDataType(dataType)) return { error: "Invalid sharing category." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase.from("buddy_sharing_settings").upsert(
    {
      user_id: user.id,
      buddy_id: buddyId,
      data_type: dataType,
      is_enabled: isEnabled,
    },
    { onConflict: "user_id,buddy_id,data_type" }
  );

  if (error) return { error: error.message };

  revalidatePath("/buddies");
  return { success: `Updated ${dataType.replace("_", " ")} sharing.` };
}

export async function postMilestoneToFeedAction(
  summary: string,
  activityType: "workout_completed" | "steps_milestone" | "streak_milestone" | "custom_win" = "custom_win"
): Promise<BuddyActionResult> {
  const clean = summary.trim().slice(0, 180);
  if (clean.length < 3) return { error: "Write a short milestone update." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  const localDate = getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);

  const { error } = await supabase.from("activity_feed").insert({
    user_id: user.id,
    activity_type: activityType,
    summary: clean,
    local_date: localDate,
  });

  if (error) return { error: error.message };

  revalidatePath("/buddies");
  return { success: "Shared win with your fitness circle!" };
}

export async function toggleReactionAction(
  activityId: string,
  reactionType: ReactionType
): Promise<BuddyActionResult> {
  if (!REACTION_TYPES.some((r) => r.value === reactionType)) {
    return { error: "Invalid reaction." };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("reactions")
    .select("id")
    .eq("activity_id", activityId)
    .eq("user_id", user.id)
    .eq("reaction_type", reactionType)
    .maybeSingle();

  if (existing) {
    await supabase.from("reactions").delete().eq("id", existing.id);
  } else {
    const { error } = await supabase.from("reactions").insert({
      activity_id: activityId,
      user_id: user.id,
      reaction_type: reactionType,
    });
    if (error) return { error: error.message };
  }

  revalidatePath("/buddies");
  return { success: "Updated reaction." };
}

export async function sendFriendInviteEmailAction(
  email: string,
  note = ""
): Promise<BuddyActionResult> {
  const parsed = inviteEmailSchema.safeParse({ email, note });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid email." };

  if (!isSmtpConfigured()) {
    return { error: "SMTP is not configured on this server yet." };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, username")
    .eq("id", user.id)
    .maybeSingle();

  let appUrl = "https://fitsync-chi-ten.vercel.app";
  try {
    appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  } catch {
    // fallback above
  }

  const inviter = profile?.full_name || profile?.username || "Your friend";
  const esc = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const safeInviter = esc(inviter);
  const safeUsername = profile?.username ? esc(profile.username) : "";
  const safeNote = parsed.data.note ? esc(parsed.data.note) : "";
  const usernameLine = safeUsername
    ? `<p>After signing up, search for username <strong>@${safeUsername}</strong> under Buddies to connect.</p>`
    : "";
  const noteLine = safeNote
    ? `<p style="color:#94a3b8;font-style:italic;">&ldquo;${safeNote}&rdquo;</p>`
    : "";

  try {
    await sendMail({
      to: parsed.data.email,
      subject: `${inviter} invited you to join FitSync`,
      html: `
        <div style="font-family:system-ui,Segoe UI,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0d1a26;color:#f1f5f9;border-radius:14px;">
          <h2 style="margin:0 0 10px;color:#34d399;">Join ${safeInviter} on FitSync</h2>
          <p style="line-height:1.5;color:#cbd5e1;">
            Track daily steps, workouts, and habits together — your weight, meals, waist, and photos always stay private unless you choose to share them.
          </p>
          ${noteLine}
          ${usernameLine}
          <a href="${appUrl}/register" style="display:inline-block;margin-top:14px;padding:10px 20px;background:#10b981;color:#052e16;font-weight:700;text-decoration:none;border-radius:8px;">
            Create Free Account
          </a>
        </div>
      `,
      text: `${inviter} invited you to join FitSync! Sign up at ${appUrl}/register${
        profile?.username ? ` and search for @${profile.username} under Buddies.` : "."
      }`,
    });
    return { success: `Invite email sent to ${parsed.data.email}!` };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not send invite email." };
  }
}
