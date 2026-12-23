"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { canManageOrg, type UserRole } from "@/modules/tenant/rbac";
import { orgBrandingSchema } from "@/modules/tenant/branding";

export type AdminActionResult = {
  error?: string;
  success?: string;
};

const globalFoodSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(40).default("other"),
  dietType: z.enum(["vegetarian", "eggetarian", "non_vegetarian"]).default("vegetarian"),
  caloriesPer100g: z.coerce.number().min(0).max(1000),
  proteinG: z.coerce.number().min(0).max(100),
  carbsG: z.coerce.number().min(0).max(100),
  fatG: z.coerce.number().min(0).max(100),
  servingName: z.string().trim().min(1).max(30).default("100 g"),
  servingGrams: z.coerce.number().positive().max(2000).default(100),
});

export async function updateOrgBrandingAction(input: {
  name: string;
  logoUrl?: string;
  accentKey: "emerald" | "cyan" | "amber" | "violet" | "rose";
}): Promise<AdminActionResult> {
  const parsed = orgBrandingSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid branding." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.organization_id || !canManageOrg(profile.role as UserRole)) {
    return { error: "Only Gym Admins can update organization branding." };
  }

  const { error } = await supabase
    .from("organizations")
    .update({
      name: parsed.data.name,
      logo_url: parsed.data.logoUrl || null,
      theme_json: { accentKey: parsed.data.accentKey },
    })
    .eq("id", profile.organization_id);

  if (error) return { error: error.message };

  await supabase.from("audit_logs").insert({
    organization_id: profile.organization_id,
    actor_id: user.id,
    action: "org.branding.updated",
    target_type: "organization",
    target_id: profile.organization_id,
    metadata_json: { name: parsed.data.name, accentKey: parsed.data.accentKey },
  });

  revalidatePath("/", "layout");
  revalidatePath("/admin");
  revalidatePath("/org");
  revalidatePath("/dashboard");
  return { success: "White-label branding updated!" };
}

export async function toggleAdaptiveRuleAction(
  ruleCode: string,
  enabled: boolean
): Promise<AdminActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, organization_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "PLATFORM_ADMIN") {
    return { error: "Only Platform Admins can toggle global adaptive rules." };
  }

  const { error } = await supabase
    .from("adaptive_rule_settings")
    .update({ enabled })
    .eq("rule_code", ruleCode);

  if (error) return { error: error.message };

  await supabase.from("audit_logs").insert({
    organization_id: profile.organization_id ?? null,
    actor_id: user.id,
    action: "rule.toggled",
    target_type: "adaptive_rule",
    target_id: ruleCode,
    metadata_json: { enabled },
  });

  revalidatePath("/admin");
  return { success: `${ruleCode} ${enabled ? "enabled" : "disabled"}.` };
}

export async function createGlobalFoodAction(input: {
  name: string;
  category: string;
  dietType: "vegetarian" | "eggetarian" | "non_vegetarian";
  caloriesPer100g: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  servingName: string;
  servingGrams: number;
}): Promise<AdminActionResult> {
  const parsed = globalFoodSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid food data." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, organization_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "PLATFORM_ADMIN") {
    return { error: "Only Platform Admins can add verified global foods." };
  }

  const { data: food, error } = await supabase
    .from("food_items")
    .insert({
      owner_id: null,
      name: parsed.data.name,
      category: parsed.data.category,
      diet_type: parsed.data.dietType,
      calories_per_100g: parsed.data.caloriesPer100g,
      protein_g: parsed.data.proteinG,
      carbs_g: parsed.data.carbsG,
      fat_g: parsed.data.fatG,
      is_indian_staple: true,
    })
    .select("id")
    .single();

  if (error || !food) return { error: error?.message ?? "Could not add global food." };

  await supabase.from("food_servings").insert({
    food_id: food.id,
    serving_name: parsed.data.servingName,
    grams: parsed.data.servingGrams,
    is_default: true,
  });

  await supabase.from("audit_logs").insert({
    organization_id: profile.organization_id ?? null,
    actor_id: user.id,
    action: "catalog.food.created",
    target_type: "food_item",
    target_id: food.id,
    metadata_json: { name: parsed.data.name },
  });

  revalidatePath("/admin");
  revalidatePath("/nutrition");
  return { success: `Added verified global food "${parsed.data.name}".` };
}
