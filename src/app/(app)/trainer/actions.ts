"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { getPreviousLocalDate } from "@/modules/nutrition/calc";
import { canViewOrgRoster } from "@/modules/tenant/rbac";
import { createStarterPlanAction } from "@/app/(app)/workouts/actions";

export type TrainerActionResult = {
  error?: string;
  success?: string;
};

const pushAssignmentSchema = z.object({
  clientId: z.string().uuid(),
  planType: z.enum(["workout_template", "nutrition_target", "coach_note"]),
  title: z.string().trim().min(2).max(100),
  note: z.string().max(400).optional().default(""),
  templateKey: z
    .enum(["home_full_body_3", "home_dumbbells_4", "gym_upper_lower_4"])
    .optional(),
  calories: z.coerce.number().int().min(1000).max(8000).optional(),
  protein_g: z.coerce.number().min(20).max(500).optional(),
  carbs_g: z.coerce.number().min(0).max(1000).optional(),
  fat_g: z.coerce.number().min(15).max(300).optional(),
});

export async function assignClientToCoachAction(clientId: string): Promise<TrainerActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };
  if (clientId === user.id) return { error: "You cannot assign yourself as a client." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.organization_id || !canViewOrgRoster(profile.role)) {
    return { error: "Only Coaches and Gym Admins in an organization can assign clients." };
  }

  const { error } = await supabase.from("coach_clients").upsert(
    {
      organization_id: profile.organization_id,
      coach_id: user.id,
      client_id: clientId,
      status: "active",
    },
    { onConflict: "coach_id,client_id" }
  );

  if (error) {
    return {
      error: error.message.includes("coach_clients")
        ? "Run supabase/migrations/0018_phase_3_2_coach_workspace.sql in Supabase first."
        : error.message,
    };
  }

  revalidatePath("/trainer");
  return { success: "Client assigned! Weight & calories remain private until they opt in." };
}

export async function unassignClientAction(assignmentId: string): Promise<TrainerActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase.from("coach_clients").delete().eq("id", assignmentId);
  if (error) return { error: error.message };

  revalidatePath("/trainer");
  return { success: "Client removed from your roster." };
}

export async function updateClientCoachConsentAction(input: {
  assignmentId: string;
  shareWeight: boolean;
  shareMeals: boolean;
}): Promise<TrainerActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("coach_clients")
    .update({
      share_weight: input.shareWeight,
      share_meals: input.shareMeals,
    })
    .eq("id", input.assignmentId)
    .eq("client_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) return { error: error.message };
  if (!updated) return { error: "Coaching link not found." };

  revalidatePath("/trainer");
  return { success: "Coach privacy preferences updated." };
}

export async function pushTemplateToClientAction(input: {
  clientId: string;
  planType: "workout_template" | "nutrition_target" | "coach_note";
  title: string;
  note?: string;
  templateKey?: "home_full_body_3" | "home_dumbbells_4" | "gym_upper_lower_4";
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
}): Promise<TrainerActionResult> {
  const parsed = pushAssignmentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid template assignment." };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.organization_id || !canViewOrgRoster(profile.role)) {
    return { error: "Only Coaches and Gym Admins can assign plans." };
  }

  const payload: Record<string, unknown> = { note: parsed.data.note };
  if (parsed.data.planType === "workout_template") {
    payload.templateKey = parsed.data.templateKey ?? "home_full_body_3";
  } else if (parsed.data.planType === "nutrition_target") {
    payload.calories = parsed.data.calories ?? 1800;
    payload.protein_g = parsed.data.protein_g ?? 110;
    payload.carbs_g = parsed.data.carbs_g ?? 180;
    payload.fat_g = parsed.data.fat_g ?? 60;
  }

  const { error } = await supabase.from("coach_plan_assignments").insert({
    organization_id: profile.organization_id,
    coach_id: user.id,
    client_id: parsed.data.clientId,
    plan_type: parsed.data.planType,
    title: parsed.data.title,
    payload_json: payload,
    status: "pending",
  });

  if (error) return { error: error.message };

  revalidatePath("/trainer");
  return { success: `Sent "${parsed.data.title}" to client for their approval!` };
}

export async function respondToCoachAssignmentAction(
  assignmentId: string,
  decision: "accepted" | "dismissed"
): Promise<TrainerActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();

  // Atomically claim pending → decision BEFORE running side effects (blocks double-click race)
  const { data: item, error: claimErr } = await supabase
    .from("coach_plan_assignments")
    .update({ status: decision, responded_at: new Date().toISOString() })
    .eq("id", assignmentId)
    .eq("client_id", user.id)
    .eq("status", "pending")
    .select("id, plan_type, payload_json")
    .maybeSingle();

  if (claimErr) return { error: claimErr.message };
  if (!item) {
    return { error: "Assignment not found or already answered." };
  }

  if (decision === "accepted") {
    const payload = (item.payload_json ?? {}) as Record<string, unknown>;
    if (item.plan_type === "workout_template" && typeof payload.templateKey === "string") {
      const res = await createStarterPlanAction(
        payload.templateKey as "home_full_body_3" | "home_dumbbells_4" | "gym_upper_lower_4"
      );
      if (res.error) {
        await supabase
          .from("coach_plan_assignments")
          .update({ status: "pending", responded_at: null })
          .eq("id", item.id)
          .eq("client_id", user.id);
        return { error: res.error };
      }
    } else if (item.plan_type === "nutrition_target") {
      const { data: profile } = await supabase
        .from("profiles")
        .select("timezone")
        .eq("id", user.id)
        .maybeSingle();
      const today = getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);
      const yesterday = getPreviousLocalDate(today, -1);

      await supabase
        .from("nutrition_targets")
        .update({ effective_to: yesterday })
        .eq("user_id", user.id)
        .is("effective_to", null)
        .lt("effective_from", today);

      await supabase
        .from("nutrition_targets")
        .delete()
        .eq("user_id", user.id)
        .eq("effective_from", today);

      const { error: targetErr } = await supabase.from("nutrition_targets").insert({
        user_id: user.id,
        effective_from: today,
        effective_to: null,
        calories: Number(payload.calories ?? 1800),
        protein_g: Number(payload.protein_g ?? 110),
        carbs_g: Number(payload.carbs_g ?? 180),
        fat_g: Number(payload.fat_g ?? 60),
      });
      if (targetErr) {
        await supabase
          .from("coach_plan_assignments")
          .update({ status: "pending", responded_at: null })
          .eq("id", item.id)
          .eq("client_id", user.id);
        return { error: targetErr.message };
      }
      revalidatePath("/nutrition");
      revalidatePath("/dashboard");
    }
  }

  revalidatePath("/trainer");
  return {
    success:
      decision === "accepted"
        ? "Coach suggestion accepted and applied!"
        : "Coach suggestion dismissed.",
  };
}
