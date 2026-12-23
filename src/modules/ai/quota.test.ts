import { describe, it, expect } from "vitest";
import { evaluateDailyQuota } from "@/modules/ai/quota";
import { parsedMealResponseSchema } from "@/modules/ai/schemas";

describe("AI quota & schemas", () => {
  it("allows calls below daily limit and blocks once exhausted", () => {
    const ok = evaluateDailyQuota(3, 15);
    expect(ok.allowed).toBe(true);
    expect(ok.remaining).toBe(12);

    const blocked = evaluateDailyQuota(15, 15);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.message).toContain("Manual logging");
  });

  it("validates structured Gemini meal parser output", () => {
    const parsed = parsedMealResponseSchema.safeParse({
      items: [
        {
          name: "Whole Wheat Roti",
          serving_name: "roti",
          grams: 35,
          quantity: 2,
          calories: 208,
          protein_g: 6.7,
          carbs_g: 39.2,
          fat_g: 2.6,
          confidence: "high",
        },
      ],
      note: "Estimated typical home-cooked portions.",
    });
    expect(parsed.success).toBe(true);
  });
});
