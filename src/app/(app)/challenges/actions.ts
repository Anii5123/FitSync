"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import {
  addDaysToLocalDate,
  CHALLENGE_TEMPLATES,
  generateInviteCode,
  type ChallengeType,
} from "@/modules/challenges/templates";

export type ChallengeActionResult = {
  error?: string;
  success?: string;
};

const groupSchema = z.object({
  name: z.string().trim().min(2, "Group name must be at least 2 characters.").max(60),
  description: z.string().max(240).optional().default(""),
});

const customStepsSchema = z.object({
  title: z.string().trim().min(3).max(80),
  targetSteps: z.coerce.number().int().min(5000).max(500000),
  durationDays: z.coerce.number().int().min(3).max(60),
  groupId: z.string().uuid().optional().nullable(),
});

async function getUserTimezone(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", userId)
    .maybeSingle();
  return data?.timezone ?? DEFAULT_TIMEZONE;
}

export async function createGroupAction(
  name: string,
  description = ""
): Promise<ChallengeActionResult> {
  const parsed = groupSchema.safeParse({ name, description });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid group name." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const inviteCode = generateInviteCode(8);

  const { data: group, error: gErr } = await supabase
    .from("groups")
    .insert({
      name: parsed.data.name,
      description: parsed.data.description ?? "",
      invite_code: inviteCode,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (gErr || !group) return { error: gErr?.message ?? "Could not create group." };

  const { error: memberErr } = await supabase.from("group_members").insert({
    group_id: group.id,
    user_id: user.id,
    role: "owner",
  });

  if (memberErr) {
    await supabase.from("groups").delete().eq("id", group.id).eq("created_by", user.id);
    return { error: `Could not add you as group owner: ${memberErr.message}` };
  }

  revalidatePath("/challenges");
  return { success: `Group "${parsed.data.name}" created! Invite code: ${inviteCode}` };
}

export async function joinGroupByCodeAction(code: string): Promise<ChallengeActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const clean = code.trim().toUpperCase();
  if (clean.length < 4) return { error: "Enter a valid invite code." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_group_by_code", { code_text: clean });

  if (error) return { error: error.message };
  const payload = data as { ok?: boolean; error?: string; group_name?: string } | null;
  if (!payload?.ok) return { error: payload?.error ?? "Invalid invite code." };

  revalidatePath("/challenges");
  return { success: `Joined group "${payload.group_name}"!` };
}

export async function leaveGroupAction(groupId: string): Promise<ChallengeActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/challenges");
  return { success: "Left group." };
}

export async function createChallengeFromTemplateAction(
  templateType: ChallengeType,
  groupId?: string | null
): Promise<ChallengeActionResult> {
  const tpl = CHALLENGE_TEMPLATES.find((t) => t.type === templateType);
  if (!tpl) return { error: "Invalid challenge template." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const tz = await getUserTimezone(supabase, user.id);
  const startDate = getLocalDateString(new Date(), tz);
  const endDate = addDaysToLocalDate(startDate, tpl.durationDays - 1);

  const { data: challenge, error } = await supabase
    .from("challenges")
    .insert({
      group_id: groupId || null,
      title: tpl.title,
      description: tpl.description,
      challenge_type: tpl.type,
      target_value: tpl.targetValue,
      unit: tpl.unit,
      start_date: startDate,
      end_date: endDate,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !challenge) return { error: error?.message ?? "Could not create challenge." };

  const { error: joinErr } = await supabase.from("challenge_participants").insert({
    challenge_id: challenge.id,
    user_id: user.id,
  });

  if (joinErr) {
    await supabase.from("challenges").delete().eq("id", challenge.id).eq("created_by", user.id);
    return { error: `Could not join newly created challenge: ${joinErr.message}` };
  }

  revalidatePath("/challenges");
  return { success: `Started "${tpl.title}"!` };
}

export async function createCustomStepsChallengeAction(input: {
  title: string;
  targetSteps: number;
  durationDays: number;
  groupId?: string | null;
}): Promise<ChallengeActionResult> {
  const parsed = customStepsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid challenge." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const tz = await getUserTimezone(supabase, user.id);
  const startDate = getLocalDateString(new Date(), tz);
  const endDate = addDaysToLocalDate(startDate, parsed.data.durationDays - 1);

  const { data: challenge, error } = await supabase
    .from("challenges")
    .insert({
      group_id: parsed.data.groupId || null,
      title: parsed.data.title,
      description: `Walk ${parsed.data.targetSteps.toLocaleString()} steps in ${parsed.data.durationDays} days.`,
      challenge_type: "custom_steps",
      target_value: parsed.data.targetSteps,
      unit: "steps",
      start_date: startDate,
      end_date: endDate,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !challenge) return { error: error?.message ?? "Could not create challenge." };

  const { error: joinErr } = await supabase.from("challenge_participants").insert({
    challenge_id: challenge.id,
    user_id: user.id,
  });

  if (joinErr) {
    await supabase.from("challenges").delete().eq("id", challenge.id).eq("created_by", user.id);
    return { error: `Could not join newly created challenge: ${joinErr.message}` };
  }

  revalidatePath("/challenges");
  return { success: `Created "${parsed.data.title}"!` };
}

export async function joinChallengeAction(challengeId: string): Promise<ChallengeActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase.from("challenge_participants").insert({
    challenge_id: challengeId,
    user_id: user.id,
  });

  if (error) return { error: error.message };

  revalidatePath("/challenges");
  return { success: "Joined challenge!" };
}

export async function leaveChallengeAction(challengeId: string): Promise<ChallengeActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("challenge_participants")
    .delete()
    .eq("challenge_id", challengeId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/challenges");
  return { success: "Left challenge." };
}
