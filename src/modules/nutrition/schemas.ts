import { z } from "zod";

export const MEAL_TYPES = [
  { value: "breakfast", label: "Breakfast", defaultTime: "08:30" },
  { value: "lunch", label: "Lunch", defaultTime: "13:00" },
  { value: "snack", label: "Snack", defaultTime: "17:00" },
  { value: "dinner", label: "Dinner", defaultTime: "20:30" },
] as const;

export type MealType = (typeof MEAL_TYPES)[number]["value"];
export type MealStatus = "planned" | "completed" | "skipped" | "delayed" | "adjusted";
export type DietType = "vegetarian" | "eggetarian" | "non_vegetarian";

export const FOOD_CATEGORIES = [
  "all",
  "roti_bread",
  "rice_grain",
  "dal_pulse",
  "sabzi_curry",
  "dairy_paneer",
  "breakfast",
  "snack",
  "protein",
  "fruit",
  "nuts_seeds",
  "beverage",
  "other",
] as const;

export const nutritionTargetSchema = z.object({
  calories: z.coerce.number().int().min(1000, "Minimum 1000 kcal for safety.").max(8000),
  protein_g: z.coerce.number().min(20).max(400),
  carbs_g: z.coerce.number().min(0).max(900),
  fat_g: z.coerce.number().min(15).max(300),
});

export const customFoodSchema = z.object({
  name: z.string().trim().min(2, "Enter a food name.").max(80),
  category: z.string().min(1).default("other"),
  diet_type: z.enum(["vegetarian", "eggetarian", "non_vegetarian"]).default("vegetarian"),
  serving_name: z.string().trim().min(1, "e.g. katori, piece, g").max(30),
  serving_grams: z.coerce.number().positive("Serving weight in grams must be > 0."),
  calories_per_serving: z.coerce.number().min(0).max(3000),
  protein_per_serving: z.coerce.number().min(0).max(200),
  carbs_per_serving: z.coerce.number().min(0).max(400),
  fat_per_serving: z.coerce.number().min(0).max(200),
});

export const logFoodItemSchema = z.object({
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  foodId: z.string().uuid(),
  servingId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().positive().max(25),
});

export const mealStatusSchema = z.object({
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  status: z.enum(["planned", "completed", "skipped", "delayed", "adjusted"]),
  note: z.string().max(200).optional().default(""),
});

export const saveComboSchema = z.object({
  name: z.string().trim().min(2, "Give this combo a name.").max(60),
  mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const planItemSchema = z.object({
  mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  scheduledTime: z.string().min(4).max(10).default("08:30"),
  foodId: z.string().uuid(),
  servingId: z.string().uuid().optional().nullable(),
  quantity: z.coerce.number().positive().max(25),
});
