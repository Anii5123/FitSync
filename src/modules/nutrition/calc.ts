export interface MacroPer100g {
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface MacroTotals {
  grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function calculateMacros(
  food: MacroPer100g,
  servingGrams: number,
  quantity: number
): MacroTotals {
  const totalGrams = round1(Math.max(0, servingGrams * quantity));
  const factor = totalGrams / 100;

  return {
    grams: totalGrams,
    calories: round1(food.calories_per_100g * factor),
    protein_g: round1(food.protein_g * factor),
    carbs_g: round1(food.carbs_g * factor),
    fat_g: round1(food.fat_g * factor),
  };
}

export function sumMacros(
  items: Array<{ calories: number; protein_g: number; carbs_g: number; fat_g: number }>
) {
  return items.reduce(
    (acc, item) => ({
      calories: Math.round(acc.calories + Number(item.calories || 0)),
      protein_g: round1(acc.protein_g + Number(item.protein_g || 0)),
      carbs_g: round1(acc.carbs_g + Number(item.carbs_g || 0)),
      fat_g: round1(acc.fat_g + Number(item.fat_g || 0)),
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 }
  );
}

/**
 * Simple, safe starting macro estimate from weight + goal.
 * Never suggests unsafe extreme deficits (enforces sensible calorie floor).
 */
export function estimateDefaultTargets(
  weightKg: number,
  goalType: "fat_loss" | "muscle_gain" | "recomposition" | "maintenance"
) {
  const safeWeight = Math.min(200, Math.max(40, weightKg || 68));
  const maintenance = Math.round(safeWeight * 29);

  let calories = maintenance;
  if (goalType === "fat_loss") calories = Math.max(1350, maintenance - 400);
  if (goalType === "recomposition") calories = Math.max(1450, maintenance - 150);
  if (goalType === "muscle_gain") calories = maintenance + 250;

  const protein_g = Math.round(safeWeight * (goalType === "maintenance" ? 1.4 : 1.6));
  const fat_g = Math.max(40, Math.round((calories * 0.25) / 9));
  const carbs_g = Math.max(
    60,
    Math.round((calories - protein_g * 4 - fat_g * 9) / 4)
  );

  return { calories, protein_g, carbs_g, fat_g };
}

export function getPreviousLocalDate(localDate: string, deltaDays = -1): string {
  const [y, m, d] = localDate.split("-").map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}
