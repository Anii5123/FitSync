"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import {
  createGoalSchema,
  updateGoalSchema,
  type GoalStatus,
} from "@/modules/fitness/goals";

export type GoalActionResult = {
  error?: string;
  success?: string;
};

export async function createGoalAction(input: {
  goalType: string;
  title: string;
  startValue?: number | string | null;
  currentValue?: number | string | null;
  targetValue: number | string;
  unit: string;
  deadline?: string | null;
  notes?: string;
}): Promise<GoalActionResult> {
  const parsed = createGoalSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check your goal details." };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase.from("fitness_goals").insert({
    user_id: user.id,
    goal_type: parsed.data.goalType,
    title: parsed.data.title,
    start_value: parsed.data.startValue,
    current_value: parsed.data.currentValue ?? parsed.data.startValue,
    target_value: parsed.data.targetValue,
    unit: parsed.data.unit,
    deadline: parsed.data.deadline,
    notes: parsed.data.notes ?? "",
    status: "active",
  });

  if (error) {
    return {
      error: error.message.includes("title") || error.message.includes("goal_type_check")
        ? "Run supabase/migrations/0023_multi_goals.sql in Supabase SQL Editor first."
        : error.message,
    };
  }

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: `Goal "${parsed.data.title}" added!` };
}

export async function updateGoalAction(input: {
  id: string;
  goalType: string;
  title: string;
  startValue?: number | string | null;
  currentValue?: number | string | null;
  targetValue: number | string;
  unit: string;
  deadline?: string | null;
  status: GoalStatus;
  notes?: string;
}): Promise<GoalActionResult> {
  const parsed = updateGoalSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid goal update." };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("fitness_goals")
    .update({
      goal_type: parsed.data.goalType,
      title: parsed.data.title,
      start_value: parsed.data.startValue,
      current_value: parsed.data.currentValue,
      target_value: parsed.data.targetValue,
      unit: parsed.data.unit,
      deadline: parsed.data.deadline,
      status: parsed.data.status,
      notes: parsed.data.notes ?? "",
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: `Updated "${parsed.data.title}".` };
}

export async function setGoalStatusAction(
  goalId: string,
  status: GoalStatus
): Promise<GoalActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("fitness_goals")
    .update({ status })
    .eq("id", goalId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return {
    success:
      status === "achieved"
        ? "Goal marked achieved! Great progress."
        : status === "active"
          ? "Goal resumed."
          : "Goal paused.",
  };
}

export async function deleteGoalAction(goalId: string): Promise<GoalActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("fitness_goals")
    .delete()
    .eq("id", goalId)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/progress");
  revalidatePath("/dashboard");
  return { success: "Goal deleted." };
}
