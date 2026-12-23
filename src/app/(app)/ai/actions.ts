"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { callGeminiJson, isGeminiConfigured } from "@/modules/ai/gemini";
import { evaluateDailyQuota, getAiDailyLimit } from "@/modules/ai/quota";
import {
  explainRecResponseSchema,
  foodSwapResponseSchema,
  parsedMealItemSchema,
  parsedMealResponseSchema,
  parseMealInputSchema,
  swapFoodInputSchema,
  type FoodSwapSuggestion,
  type ParsedMealItem,
} from "@/modules/ai/schemas";
import type { MealType } from "@/modules/nutrition/schemas";
import { refreshDailySummary } from "@/modules/habits/summary";

async function checkAndGetContext() {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." as const };

  const supabase = await createClient();
  const [{ data: profile }, { data: fitness }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("fitness_profiles")
      .select("diet_type, allergies_json")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const localDate = getLocalDateString(new Date(), profile?.timezone ?? DEFAULT_TIMEZONE);
  const limit = getAiDailyLimit();

  const { count } = await supabase
    .from("ai_usage_logs")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("local_date", localDate);

  const quota = evaluateDailyQuota(count ?? 0, limit);
  return {
    supabase,
    user,
    localDate,
    quota,
    dietType: fitness?.diet_type ?? "mixed",
    allergies: Array.isArray(fitness?.allergies_json) ? (fitness.allergies_json as string[]) : [],
  };
}

export async function getAiQuotaSummaryAction() {
  const ctx = await checkAndGetContext();
  if ("error" in ctx) return { remaining: 0, limit: getAiDailyLimit(), configured: isGeminiConfigured() };
  return {
    remaining: ctx.quota.remaining,
    limit: ctx.quota.limit,
    configured: isGeminiConfigured(),
  };
}

export async function parseMealTextAction(input: {
  text: string;
  mealType: MealType;
  localDate: string;
}): Promise<{
  error?: string;
  items?: ParsedMealItem[];
  note?: string;
  remaining?: number;
}> {
  const parsed = parseMealInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid meal text." };

  const ctx = await checkAndGetContext();
  if ("error" in ctx) return { error: ctx.error };
  if (!isGeminiConfigured()) {
    return { error: "GEMINI_API_KEY is not configured yet. Use manual search below." };
  }
  if (!ctx.quota.allowed) {
    return { error: ctx.quota.message, remaining: 0 };
  }

  const prompt = `Parse this Indian meal description into structured nutrition items for a ${parsed.data.mealType}.
User text: "${parsed.data.text}"
User diet preference: ${ctx.dietType}
Allergies to note: ${ctx.allergies.join(", ") || "none"}

Return JSON strictly matching:
{
  "items": [
    {
      "name": "string (clean food name)",
      "serving_name": "string (e.g. roti, katori, piece, tbsp, cup, glass, g)",
      "grams": number (grams for 1 serving),
      "quantity": number (how many servings),
      "calories": number (TOTAL calories for quantity * grams),
      "protein_g": number (TOTAL protein grams for quantity * grams),
      "carbs_g": number (TOTAL carbs grams for quantity * grams),
      "fat_g": number (TOTAL fat grams for quantity * grams),
      "confidence": "high" | "medium" | "low"
    }
  ],
  "note": "short 1-sentence assumption note"
}`;

  try {
    const result = await callGeminiJson(prompt, parsedMealResponseSchema);
    await ctx.supabase.from("ai_usage_logs").insert({
      user_id: ctx.user.id,
      local_date: ctx.localDate,
      endpoint: "parse_meal",
      tokens_used: result.tokensUsed,
      success: true,
    });

    return {
      items: result.data.items,
      note: result.data.note,
      remaining: Math.max(0, ctx.quota.remaining - 1),
    };
  } catch (err) {
    await ctx.supabase.from("ai_usage_logs").insert({
      user_id: ctx.user.id,
      local_date: ctx.localDate,
      endpoint: "parse_meal",
      tokens_used: 0,
      success: false,
    });
    return { error: err instanceof Error ? err.message : "Could not parse meal text." };
  }
}

export async function logAiParsedItemsAction(input: {
  items: ParsedMealItem[];
  mealType: MealType;
  localDate: string;
}): Promise<{ error?: string; success?: string }> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.localDate)) {
    return { error: "Invalid date format." };
  }

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const validatedItems = input.items
    .map((item) => parsedMealItemSchema.safeParse(item))
    .filter((r): r is { success: true; data: ParsedMealItem } => r.success)
    .map((r) => r.data);

  if (validatedItems.length === 0) return { error: "No valid items to log." };

  const supabase = await createClient();

  const { data: existingLog } = await supabase
    .from("meal_logs")
    .select("id")
    .eq("user_id", user.id)
    .eq("local_date", input.localDate)
    .eq("meal_type", input.mealType)
    .maybeSingle();

  let logId = existingLog?.id as string | undefined;
  if (!logId) {
    const { data: created, error: logErr } = await supabase
      .from("meal_logs")
      .insert({
        user_id: user.id,
        local_date: input.localDate,
        meal_type: input.mealType,
        status: "completed",
        source: "ai_parsed",
      })
      .select("id")
      .single();
    if (logErr || !created) return { error: logErr?.message ?? "Could not create meal log." };
    logId = created.id;
  } else {
    await supabase
      .from("meal_logs")
      .update({ status: "completed", logged_at: new Date().toISOString() })
      .eq("id", logId);
  }

  const rows = validatedItems.map((i) => ({
    meal_log_id: logId,
    food_id: null,
    food_name_snapshot: i.name,
    serving_name_snapshot: i.serving_name,
    grams: Math.round(i.grams * i.quantity * 10) / 10,
    quantity: i.quantity,
    calories: Math.round(i.calories * 10) / 10,
    protein_g: Math.round(i.protein_g * 10) / 10,
    carbs_g: Math.round(i.carbs_g * 10) / 10,
    fat_g: Math.round(i.fat_g * 10) / 10,
  }));

  const { error } = await supabase.from("meal_log_items").insert(rows);
  if (error) return { error: error.message };

  await refreshDailySummary(supabase, user.id, input.localDate);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: `Logged ${rows.length} AI-parsed item(s) to ${input.mealType}!` };
}

export async function suggestFoodSwapsAction(input: {
  foodName: string;
  reason?: string;
}): Promise<{ error?: string; swaps?: FoodSwapSuggestion[]; remaining?: number }> {
  const parsed = swapFoodInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input." };

  const ctx = await checkAndGetContext();
  if ("error" in ctx) return { error: ctx.error };
  if (!isGeminiConfigured()) return { error: "GEMINI_API_KEY is not configured yet." };
  if (!ctx.quota.allowed) return { error: ctx.quota.message, remaining: 0 };

  const prompt = `Suggest 3 practical Indian food swaps for "${parsed.data.foodName}".
Reason for swap: "${parsed.data.reason}"
User diet preference: ${ctx.dietType} (if "mixed", include both veg and non-veg options)
Allergies (STRICTLY AVOID): ${ctx.allergies.join(", ") || "none"}

Return JSON strictly matching:
{
  "swaps": [
    {
      "name": "string",
      "portion": "string (Indian household portion)",
      "approx_calories": number,
      "approx_protein_g": number,
      "reason": "short practical reason"
    }
  ]
}`;

  try {
    const result = await callGeminiJson(prompt, foodSwapResponseSchema);
    await ctx.supabase.from("ai_usage_logs").insert({
      user_id: ctx.user.id,
      local_date: ctx.localDate,
      endpoint: "swap_food",
      tokens_used: result.tokensUsed,
      success: true,
    });
    return {
      swaps: result.data.swaps,
      remaining: Math.max(0, ctx.quota.remaining - 1),
    };
  } catch (err) {
    await ctx.supabase.from("ai_usage_logs").insert({
      user_id: ctx.user.id,
      local_date: ctx.localDate,
      endpoint: "swap_food",
      tokens_used: 0,
      success: false,
    });
    return { error: err instanceof Error ? err.message : "Could not generate swaps." };
  }
}

export async function explainRecommendationAction(
  recommendationId: string
): Promise<{ error?: string; friendly?: string; tip?: string; remaining?: number }> {
  const ctx = await checkAndGetContext();
  if ("error" in ctx) return { error: ctx.error };
  if (!isGeminiConfigured()) return { error: "GEMINI_API_KEY is not configured yet." };
  if (!ctx.quota.allowed) return { error: ctx.quota.message, remaining: 0 };

  const { data: rec } = await ctx.supabase
    .from("recommendations")
    .select("id, rule_code, trigger_summary, explanation")
    .eq("id", recommendationId)
    .eq("user_id", ctx.user.id)
    .maybeSingle();

  if (!rec) return { error: "Recommendation not found." };

  const prompt = `Rewrite this deterministic fitness coach recommendation into a warm, encouraging, concise explanation without changing its safety guidance (no starvation, no meal doubling, no calorie cuts).
Rule: ${rec.rule_code}
Trigger: ${rec.trigger_summary}
Original explanation: ${rec.explanation}
Diet preference: ${ctx.dietType}

Return JSON strictly matching:
{
  "friendly_explanation": "2 calm encouraging sentences",
  "quick_tip": "1 short actionable Indian-friendly tip"
}`;

  try {
    const result = await callGeminiJson(prompt, explainRecResponseSchema);
    await ctx.supabase.from("ai_usage_logs").insert({
      user_id: ctx.user.id,
      local_date: ctx.localDate,
      endpoint: "explain_rec",
      tokens_used: result.tokensUsed,
      success: true,
    });

    await ctx.supabase
      .from("recommendations")
      .update({
        origin: "ai_explained",
        ai_explanation_json: {
          friendly: result.data.friendly_explanation,
          tip: result.data.quick_tip,
        },
      })
      .eq("id", rec.id)
      .eq("user_id", ctx.user.id);

    revalidatePath("/coach");
    return {
      friendly: result.data.friendly_explanation,
      tip: result.data.quick_tip,
      remaining: Math.max(0, ctx.quota.remaining - 1),
    };
  } catch (err) {
    await ctx.supabase.from("ai_usage_logs").insert({
      user_id: ctx.user.id,
      local_date: ctx.localDate,
      endpoint: "explain_rec",
      tokens_used: 0,
      success: false,
    });
    return { error: err instanceof Error ? err.message : "Could not explain with AI." };
  }
}
