import { z } from "zod";

export const parsedMealItemSchema = z.object({
  name: z.string().min(1).max(100),
  serving_name: z.string().min(1).max(40),
  grams: z.coerce.number().positive().max(3000),
  quantity: z.coerce.number().positive().max(25).default(1),
  calories: z.coerce.number().min(0).max(5000),
  protein_g: z.coerce.number().min(0).max(300),
  carbs_g: z.coerce.number().min(0).max(600),
  fat_g: z.coerce.number().min(0).max(300),
  confidence: z.enum(["high", "medium", "low"]).default("medium"),
});

export type ParsedMealItem = z.infer<typeof parsedMealItemSchema>;

export const parsedMealResponseSchema = z.object({
  items: z.array(parsedMealItemSchema).min(1).max(12),
  note: z.string().max(200).optional().default(""),
});

export const foodSwapResponseSchema = z.object({
  swaps: z
    .array(
      z.object({
        name: z.string().min(1).max(100),
        portion: z.string().min(1).max(60),
        approx_calories: z.coerce.number().min(0).max(2000),
        approx_protein_g: z.coerce.number().min(0).max(200),
        reason: z.string().min(1).max(160),
      })
    )
    .min(1)
    .max(4),
});

export type FoodSwapSuggestion = z.infer<typeof foodSwapResponseSchema>["swaps"][number];

export const explainRecResponseSchema = z.object({
  friendly_explanation: z.string().min(1).max(400),
  quick_tip: z.string().min(1).max(200),
});

export const parseMealInputSchema = z.object({
  text: z.string().trim().min(3, "Describe what you ate (at least 3 chars).").max(400),
  mealType: z.enum(["breakfast", "lunch", "snack", "dinner"]),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const swapFoodInputSchema = z.object({
  foodName: z.string().trim().min(2, "Enter a food name to swap.").max(100),
  reason: z.string().trim().max(160).optional().default("Want a healthier or easier option"),
});
