import { redirect } from "next/navigation";
import {
  NutritionClient,
  type FoodItemDTO,
  type MealLogDTO,
  type PlanItemDTO,
} from "@/components/nutrition/nutrition-client";
import { AiMealParserPanel } from "@/components/nutrition/ai-meal-parser";
import { getAiDailyLimit } from "@/modules/ai/quota";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { calculateMacros, estimateDefaultTargets } from "@/modules/nutrition/calc";
import type { MealStatus, MealType } from "@/modules/nutrition/schemas";

export default async function NutritionPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">
        Connect Supabase in <code>.env.local</code> to use Nutrition &amp; Indian meal logging.
      </div>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const supabase = await createClient();

  const params = await searchParams;

  const [{ data: profile }, { data: fitness }, { data: latestWeight }] = await Promise.all([
    supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle(),
    supabase
      .from("fitness_profiles")
      .select("goal_type, diet_type")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("weight_logs")
      .select("weight_kg")
      .eq("user_id", user.id)
      .order("local_date", { ascending: false })
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const timezone = profile?.timezone ?? DEFAULT_TIMEZONE;
  const today = getLocalDateString(new Date(), timezone);
  const selectedDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : today;

  const [
    { data: targetRow },
    { data: foodsRaw },
    { data: logsRaw },
    { data: planRow },
    { data: combosRaw },
    { count: aiUsedToday },
  ] = await Promise.all([
    supabase
      .from("nutrition_targets")
      .select("calories, protein_g, carbs_g, fat_g")
      .eq("user_id", user.id)
      .lte("effective_from", selectedDate)
      .or(`effective_to.is.null,effective_to.gte.${selectedDate}`)
      .order("effective_from", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("food_items")
      .select(
        "id, name, category, diet_type, calories_per_100g, protein_g, carbs_g, fat_g, owner_id, food_servings(id, serving_name, grams, is_default)"
      )
      .order("name", { ascending: true }),
    supabase
      .from("meal_logs")
      .select(
        "id, meal_type, status, meal_log_items(id, food_name_snapshot, serving_name_snapshot, quantity, grams, calories, protein_g, carbs_g, fat_g)"
      )
      .eq("user_id", user.id)
      .eq("local_date", selectedDate),
    supabase
      .from("meal_plans")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle(),
    supabase
      .from("saved_meals")
      .select("id, name, meal_type, total_calories, total_protein_g")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("ai_usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("local_date", today),
  ]);

  let planItems: PlanItemDTO[] = [];
  if (planRow?.id) {
    const { data: piRaw } = await supabase
      .from("meal_plan_items")
      .select(
        "id, meal_type, scheduled_time, quantity, food_items(name, calories_per_100g, protein_g, carbs_g, fat_g), food_servings(serving_name, grams)"
      )
      .eq("plan_id", planRow.id)
      .order("scheduled_time", { ascending: true });

    planItems = (piRaw ?? []).map((p) => {
      const f = Array.isArray(p.food_items) ? p.food_items[0] : p.food_items;
      const s = Array.isArray(p.food_servings) ? p.food_servings[0] : p.food_servings;
      const macros = calculateMacros(
        {
          calories_per_100g: Number(f?.calories_per_100g ?? 0),
          protein_g: Number(f?.protein_g ?? 0),
          carbs_g: Number(f?.carbs_g ?? 0),
          fat_g: Number(f?.fat_g ?? 0),
        },
        s ? Number(s.grams) : 100,
        Number(p.quantity)
      );
      return {
        id: p.id,
        meal_type: p.meal_type as MealType,
        scheduled_time: p.scheduled_time,
        quantity: Number(p.quantity),
        food_name: f?.name ?? "Food",
        serving_name: s?.serving_name ?? "100 g",
        calories: macros.calories,
        protein_g: macros.protein_g,
      };
    });
  }

  const foods: FoodItemDTO[] = (foodsRaw ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    category: f.category,
    diet_type: f.diet_type,
    calories_per_100g: Number(f.calories_per_100g),
    protein_g: Number(f.protein_g),
    carbs_g: Number(f.carbs_g),
    fat_g: Number(f.fat_g),
    owner_id: f.owner_id,
    servings: Array.isArray(f.food_servings)
      ? f.food_servings.map((s) => ({
          id: s.id,
          serving_name: s.serving_name,
          grams: Number(s.grams),
          is_default: Boolean(s.is_default),
        }))
      : [],
  }));

  const mealLogs: MealLogDTO[] = (logsRaw ?? []).map((l) => ({
    id: l.id,
    meal_type: l.meal_type as MealType,
    status: l.status as MealStatus,
    items: Array.isArray(l.meal_log_items)
      ? l.meal_log_items.map((i) => ({
          id: i.id,
          food_name_snapshot: i.food_name_snapshot,
          serving_name_snapshot: i.serving_name_snapshot,
          quantity: Number(i.quantity),
          grams: Number(i.grams),
          calories: Number(i.calories),
          protein_g: Number(i.protein_g),
          carbs_g: Number(i.carbs_g),
          fat_g: Number(i.fat_g),
        }))
      : [],
  }));

  const fallbackTargets = estimateDefaultTargets(
    latestWeight ? Number(latestWeight.weight_kg) : 68,
    (fitness?.goal_type as "fat_loss" | "muscle_gain" | "recomposition" | "maintenance") ??
      "fat_loss"
  );

  const targets = targetRow
    ? {
        calories: Number(targetRow.calories),
        protein_g: Number(targetRow.protein_g),
        carbs_g: Number(targetRow.carbs_g),
        fat_g: Number(targetRow.fat_g),
      }
    : fallbackTargets;

  const aiLimit = getAiDailyLimit();
  const aiRemaining = Math.max(0, aiLimit - (aiUsedToday ?? 0));

  return (
    <div className="space-y-5">
      <AiMealParserPanel
        selectedDate={selectedDate}
        initialRemaining={aiRemaining}
        dailyLimit={aiLimit}
      />
      <NutritionClient
        selectedDate={selectedDate}
        today={today}
        targets={targets}
        hasSavedTarget={Boolean(targetRow)}
        foods={foods}
        mealLogs={mealLogs}
        planItems={planItems}
        savedCombos={(combosRaw ?? []).map((c) => ({
          id: c.id,
          name: c.name,
          meal_type: c.meal_type as MealType,
          total_calories: Number(c.total_calories),
          total_protein_g: Number(c.total_protein_g),
        }))}
        userDietType={fitness?.diet_type ?? "mixed"}
      />
    </div>
  );
}
