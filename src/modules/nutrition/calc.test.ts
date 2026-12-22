import { describe, it, expect } from "vitest";
import {
  calculateMacros,
  estimateDefaultTargets,
  getPreviousLocalDate,
  sumMacros,
} from "@/modules/nutrition/calc";

describe("nutrition calculations", () => {
  it("calculates macros accurately from per-100g values and Indian serving size", () => {
    // 2 whole wheat rotis (~35g each)
    const roti = { calories_per_100g: 297, protein_g: 9.6, carbs_g: 56, fat_g: 3.7 };
    const result = calculateMacros(roti, 35, 2);
    expect(result.grams).toBe(70);
    expect(result.calories).toBeCloseTo(207.9, 1);
    expect(result.protein_g).toBeCloseTo(6.7, 1);
  });

  it("sums logged items cleanly", () => {
    const total = sumMacros([
      { calories: 208, protein_g: 6.7, carbs_g: 39.2, fat_g: 2.6 },
      { calories: 165, protein_g: 9.0, carbs_g: 22.0, fat_g: 4.5 },
    ]);
    expect(total.calories).toBe(373);
    expect(total.protein_g).toBe(15.7);
  });

  it("enforces safe calorie floor when estimating fat loss targets", () => {
    const light = estimateDefaultTargets(48, "fat_loss");
    expect(light.calories).toBeGreaterThanOrEqual(1350);
    const avg = estimateDefaultTargets(69.5, "fat_loss");
    expect(avg.protein_g).toBeGreaterThan(100);
  });

  it("shifts local YYYY-MM-DD dates across month boundaries", () => {
    expect(getPreviousLocalDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(getPreviousLocalDate("2026-12-31", 1)).toBe("2027-01-01");
  });
});
