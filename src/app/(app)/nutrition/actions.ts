"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { calculateMacros, getPreviousLocalDate } from "@/modules/nutrition/calc";
import { refreshDailySummary } from "@/modules/habits/summary";
import {
  customFoodSchema,
  logFoodItemSchema,
  mealStatusSchema,
  nutritionTargetSchema,
  planItemSchema,
  saveComboSchema,
  type MealType,
} from "@/modules/nutrition/schemas";

export type NutritionActionResult = {
  error?: string;
  success?: string;
};

async function getAuthContext() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, timezone: DEFAULT_TIMEZONE };

  const { data: profile } = await supabase
    .from("profiles")
    .select("timezone")
    .eq("id", user.id)
    .maybeSingle();

  return {
    supabase,
    user,
    timezone: profile?.timezone ?? DEFAULT_TIMEZONE,
  };
}

async function ensureMealLog(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  localDate: string,
  mealType: MealType,
  source: "manual" | "plan" | "combo" | "copy" | "ai_parsed" = "manual",
  status: "planned" | "completed" | "skipped" | "delayed" | "adjusted" = "completed"
) {
  const { data: existing } = await supabase
    .from("meal_logs")
    .select("id")
    .eq("user_id", userId)
    .eq("local_date", localDate)
    .eq("meal_type", mealType)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("meal_logs")
      .update({ status, logged_at: new Date().toISOString() })
      .eq("id", existing.id);
    return existing.id as string;
  }

  const { data: created, error } = await supabase
    .from("meal_logs")
    .insert({
      user_id: userId,
      local_date: localDate,
      meal_type: mealType,
      status,
      source,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(error?.message ?? "Could not create meal log.");
  }
  return created.id as string;
}

export async function saveNutritionTargetAction(
  input: { calories: number; protein_g: number; carbs_g: number; fat_g: number }
): Promise<NutritionActionResult> {
  const parsed = nutritionTargetSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid targets." };
  }

  const { supabase, user, timezone } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const today = getLocalDateString(new Date(), timezone);
  const yesterday = getPreviousLocalDate(today, -1);

  // Close open target effective yesterday (so past reports never shift)
  await supabase
    .from("nutrition_targets")
    .update({ effective_to: yesterday })
    .eq("user_id", user.id)
    .is("effective_to", null)
    .lt("effective_from", today);

  // Replace same-day target if user tweaks twice in one day
  await supabase
    .from("nutrition_targets")
    .delete()
    .eq("user_id", user.id)
    .eq("effective_from", today);

  const { error } = await supabase.from("nutrition_targets").insert({
    user_id: user.id,
    effective_from: today,
    effective_to: null,
    ...parsed.data,
  });

  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: "Nutrition targets updated from today forward." };
}

export async function logFoodItemAction(input: {
  localDate: string;
  mealType: MealType;
  foodId: string;
  servingId?: string | null;
  quantity: number;
}): Promise<NutritionActionResult> {
  const parsed = logFoodItemSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid food entry." };
  }

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { data: food } = await supabase
    .from("food_items")
    .select("id, name, calories_per_100g, protein_g, carbs_g, fat_g")
    .eq("id", parsed.data.foodId)
    .maybeSingle();

  if (!food) return { error: "Food item not found." };

  let servingName = "100 g";
  let servingGrams = 100;

  if (parsed.data.servingId) {
    const { data: serving } = await supabase
      .from("food_servings")
      .select("serving_name, grams")
      .eq("id", parsed.data.servingId)
      .maybeSingle();

    if (serving) {
      servingName = serving.serving_name;
      servingGrams = Number(serving.grams);
    }
  }

  const totals = calculateMacros(
    {
      calories_per_100g: Number(food.calories_per_100g),
      protein_g: Number(food.protein_g),
      carbs_g: Number(food.carbs_g),
      fat_g: Number(food.fat_g),
    },
    servingGrams,
    parsed.data.quantity
  );

  try {
    const logId = await ensureMealLog(
      supabase,
      user.id,
      parsed.data.localDate,
      parsed.data.mealType,
      "manual",
      "completed"
    );

    const { error } = await supabase.from("meal_log_items").insert({
      meal_log_id: logId,
      food_id: food.id,
      food_name_snapshot: food.name,
      serving_name_snapshot: servingName,
      grams: totals.grams,
      quantity: parsed.data.quantity,
      calories: totals.calories,
      protein_g: totals.protein_g,
      carbs_g: totals.carbs_g,
      fat_g: totals.fat_g,
    });

    if (error) return { error: error.message };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to log food." };
  }

  await refreshDailySummary(supabase, user.id, parsed.data.localDate);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: `Added ${food.name}` };
}

export async function deleteMealLogItemAction(itemId: string): Promise<NutritionActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { data: item } = await supabase
    .from("meal_log_items")
    .select("meal_logs(local_date)")
    .eq("id", itemId)
    .maybeSingle();

  const mlRaw = item ? (Array.isArray(item.meal_logs) ? item.meal_logs[0] : item.meal_logs) : null;
  const affectedDate = (mlRaw as { local_date?: string } | null)?.local_date;

  const { error } = await supabase.from("meal_log_items").delete().eq("id", itemId);
  if (error) return { error: error.message };

  if (affectedDate) {
    await refreshDailySummary(supabase, user.id, affectedDate);
  }
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: "Item removed." };
}

export async function markMealStatusAction(input: {
  localDate: string;
  mealType: MealType;
  status: "planned" | "completed" | "skipped" | "delayed" | "adjusted";
  note?: string;
}): Promise<NutritionActionResult> {
  const parsed = mealStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid status." };
  }

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  try {
    const logId = await ensureMealLog(
      supabase,
      user.id,
      parsed.data.localDate,
      parsed.data.mealType,
      "manual",
      parsed.data.status
    );

    if (parsed.data.note !== undefined) {
      await supabase
        .from("meal_logs")
        .update({ note: parsed.data.note })
        .eq("id", logId);
    }
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not update meal status." };
  }

  await refreshDailySummary(supabase, user.id, parsed.data.localDate);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: `Marked ${parsed.data.mealType} as ${parsed.data.status}.` };
}

export async function logPlannedMealAction(
  localDate: string,
  mealType: MealType
): Promise<NutritionActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { data: plan } = await supabase
    .from("meal_plans")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (!plan) return { error: "No active meal plan yet. Add items under the Plan tab." };

  const { data: planItems } = await supabase
    .from("meal_plan_items")
    .select(
      "quantity, food_id, food_items(id, name, calories_per_100g, protein_g, carbs_g, fat_g), food_servings(serving_name, grams)"
    )
    .eq("plan_id", plan.id)
    .eq("meal_type", mealType);

  if (!planItems || planItems.length === 0) {
    return { error: `No planned items for ${mealType}. Add them in the Plan tab.` };
  }

  try {
    const logId = await ensureMealLog(supabase, user.id, localDate, mealType, "plan", "completed");

    const rows = planItems.map((pi) => {
      const foodRaw = Array.isArray(pi.food_items) ? pi.food_items[0] : pi.food_items;
      const servRaw = Array.isArray(pi.food_servings) ? pi.food_servings[0] : pi.food_servings;
      const servingGrams = servRaw ? Number(servRaw.grams) : 100;
      const servingName = servRaw ? servRaw.serving_name : "100 g";
      const qty = Number(pi.quantity);

      const macros = calculateMacros(
        {
          calories_per_100g: Number(foodRaw?.calories_per_100g ?? 0),
          protein_g: Number(foodRaw?.protein_g ?? 0),
          carbs_g: Number(foodRaw?.carbs_g ?? 0),
          fat_g: Number(foodRaw?.fat_g ?? 0),
        },
        servingGrams,
        qty
      );

      return {
        meal_log_id: logId,
        food_id: pi.food_id,
        food_name_snapshot: foodRaw?.name ?? "Planned food",
        serving_name_snapshot: servingName,
        grams: macros.grams,
        quantity: qty,
        calories: macros.calories,
        protein_g: macros.protein_g,
        carbs_g: macros.carbs_g,
        fat_g: macros.fat_g,
      };
    });

    const { error } = await supabase.from("meal_log_items").insert(rows);
    if (error) return { error: error.message };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not log planned meal." };
  }

  await refreshDailySummary(supabase, user.id, localDate);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: `Logged planned ${mealType}!` };
}

export async function copyYesterdayMealAction(
  localDate: string,
  mealType: MealType
): Promise<NutritionActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const yesterday = getPreviousLocalDate(localDate, -1);

  const { data: prevLog } = await supabase
    .from("meal_logs")
    .select("id")
    .eq("user_id", user.id)
    .eq("local_date", yesterday)
    .eq("meal_type", mealType)
    .maybeSingle();

  if (!prevLog) return { error: `No ${mealType} logged yesterday (${yesterday}).` };

  const { data: prevItems } = await supabase
    .from("meal_log_items")
    .select(
      "food_id, food_name_snapshot, serving_name_snapshot, grams, quantity, calories, protein_g, carbs_g, fat_g"
    )
    .eq("meal_log_id", prevLog.id);

  if (!prevItems || prevItems.length === 0) {
    return { error: `Yesterday's ${mealType} had no food items.` };
  }

  try {
    const logId = await ensureMealLog(supabase, user.id, localDate, mealType, "copy", "completed");

    const { error } = await supabase.from("meal_log_items").insert(
      prevItems.map((i) => ({ ...i, meal_log_id: logId }))
    );

    if (error) return { error: error.message };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not copy yesterday's meal." };
  }

  await refreshDailySummary(supabase, user.id, localDate);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: `Copied yesterday's ${mealType}!` };
}

export async function saveCurrentMealAsComboAction(input: {
  name: string;
  mealType: MealType;
  localDate: string;
}): Promise<NutritionActionResult> {
  const parsed = saveComboSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid combo name." };
  }

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { data: log } = await supabase
    .from("meal_logs")
    .select("id")
    .eq("user_id", user.id)
    .eq("local_date", parsed.data.localDate)
    .eq("meal_type", parsed.data.mealType)
    .maybeSingle();

  if (!log) return { error: "Log at least one item in this meal first." };

  const { data: items } = await supabase
    .from("meal_log_items")
    .select(
      "food_id, food_name_snapshot, serving_name_snapshot, grams, quantity, calories, protein_g, carbs_g, fat_g"
    )
    .eq("meal_log_id", log.id);

  if (!items || items.length === 0) {
    return { error: "Log at least one item in this meal first." };
  }

  const totalCalories = Math.round(items.reduce((s, i) => s + Number(i.calories), 0));
  const totalProtein = Math.round(items.reduce((s, i) => s + Number(i.protein_g), 0) * 10) / 10;

  const { error } = await supabase.from("saved_meals").insert({
    user_id: user.id,
    name: parsed.data.name,
    meal_type: parsed.data.mealType,
    items_json: items,
    total_calories: totalCalories,
    total_protein_g: totalProtein,
  });

  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  return { success: `Saved combo "${parsed.data.name}"!` };
}

export async function logSavedComboAction(
  comboId: string,
  localDate: string,
  mealType: MealType
): Promise<NutritionActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { data: combo } = await supabase
    .from("saved_meals")
    .select("name, items_json")
    .eq("id", comboId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!combo || !Array.isArray(combo.items_json) || combo.items_json.length === 0) {
    return { error: "Saved combo not found." };
  }

  try {
    const logId = await ensureMealLog(supabase, user.id, localDate, mealType, "combo", "completed");

    const items = (combo.items_json as Array<Record<string, unknown>>).map((i) => ({
      meal_log_id: logId,
      food_id: (i.food_id as string | null) ?? null,
      food_name_snapshot: String(i.food_name_snapshot ?? "Saved item"),
      serving_name_snapshot: String(i.serving_name_snapshot ?? "serving"),
      grams: Number(i.grams ?? 100),
      quantity: Number(i.quantity ?? 1),
      calories: Number(i.calories ?? 0),
      protein_g: Number(i.protein_g ?? 0),
      carbs_g: Number(i.carbs_g ?? 0),
      fat_g: Number(i.fat_g ?? 0),
    }));

    const { error } = await supabase.from("meal_log_items").insert(items);
    if (error) return { error: error.message };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Could not log saved combo." };
  }

  await refreshDailySummary(supabase, user.id, localDate);
  revalidatePath("/nutrition");
  revalidatePath("/dashboard");
  return { success: `Logged combo "${combo.name}"!` };
}

export async function createCustomFoodAction(
  _prev: NutritionActionResult,
  formData: FormData
): Promise<NutritionActionResult> {
  const parsed = customFoodSchema.safeParse({
    name: formData.get("name"),
    category: formData.get("category") || "other",
    diet_type: formData.get("diet_type") || "vegetarian",
    serving_name: formData.get("serving_name"),
    serving_grams: formData.get("serving_grams"),
    calories_per_serving: formData.get("calories_per_serving"),
    protein_per_serving: formData.get("protein_per_serving"),
    carbs_per_serving: formData.get("carbs_per_serving"),
    fat_per_serving: formData.get("fat_per_serving"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid custom food." };
  }

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const d = parsed.data;
  const factor = 100 / d.serving_grams;

  const { data: food, error: foodErr } = await supabase
    .from("food_items")
    .insert({
      owner_id: user.id,
      name: d.name,
      category: d.category,
      diet_type: d.diet_type,
      calories_per_100g: Math.round(d.calories_per_serving * factor * 10) / 10,
      protein_g: Math.round(d.protein_per_serving * factor * 10) / 10,
      carbs_g: Math.round(d.carbs_per_serving * factor * 10) / 10,
      fat_g: Math.round(d.fat_per_serving * factor * 10) / 10,
      fiber_g: 0,
      is_indian_staple: false,
    })
    .select("id")
    .single();

  if (foodErr || !food) return { error: foodErr?.message ?? "Could not save food." };

  await supabase.from("food_servings").insert([
    { food_id: food.id, serving_name: d.serving_name, grams: d.serving_grams, is_default: true },
    { food_id: food.id, serving_name: "100 g", grams: 100, is_default: false },
  ]);

  revalidatePath("/nutrition");
  return { success: `Custom food "${d.name}" created!` };
}

export async function addPlannedMealItemAction(input: {
  mealType: MealType;
  scheduledTime: string;
  foodId: string;
  servingId?: string | null;
  quantity: number;
}): Promise<NutritionActionResult> {
  const parsed = planItemSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid plan item." };
  }

  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  let { data: plan } = await supabase
    .from("meal_plans")
    .select("id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (!plan) {
    const { data: created, error } = await supabase
      .from("meal_plans")
      .insert({ user_id: user.id, name: "Daily Meal Plan", is_active: true })
      .select("id")
      .single();
    if (error || !created) return { error: error?.message ?? "Could not create meal plan." };
    plan = created;
  }

  const { error } = await supabase.from("meal_plan_items").insert({
    plan_id: plan.id,
    meal_type: parsed.data.mealType,
    scheduled_time: parsed.data.scheduledTime,
    food_id: parsed.data.foodId,
    serving_id: parsed.data.servingId ?? null,
    quantity: parsed.data.quantity,
  });

  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  return { success: "Added to your daily meal plan." };
}

export async function deletePlannedMealItemAction(id: string): Promise<NutritionActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase.from("meal_plan_items").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  return { success: "Removed from plan." };
}

export async function deleteSavedComboAction(id: string): Promise<NutritionActionResult> {
  const { supabase, user } = await getAuthContext();
  if (!user) return { error: "Please sign in first." };

  const { error } = await supabase
    .from("saved_meals")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) return { error: error.message };

  revalidatePath("/nutrition");
  return { success: "Combo deleted." };
}
