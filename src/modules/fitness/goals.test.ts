import { describe, expect, it } from "vitest";
import { computeGoalProgressPct, createGoalSchema } from "./goals";

describe("multi-goal progress helpers", () => {
  it("computes increasing goals (dumbbells, steps) accurately", () => {
    expect(
      computeGoalProgressPct({
        goalType: "dumbbell_weight",
        startValue: 5,
        currentValue: 7.5,
        targetValue: 10,
      })
    ).toBe(50);

    expect(
      computeGoalProgressPct({
        goalType: "daily_steps",
        startValue: null,
        currentValue: 8000,
        targetValue: 10000,
      })
    ).toBe(80);
  });

  it("computes decreasing goals (weight loss, waist) accurately", () => {
    expect(
      computeGoalProgressPct({
        goalType: "target_weight",
        startValue: 70,
        currentValue: 66,
        targetValue: 62,
      })
    ).toBe(50);

    expect(
      computeGoalProgressPct({
        goalType: "target_weight",
        startValue: 70,
        currentValue: 61,
        targetValue: 62,
      })
    ).toBe(100);
  });

  it("returns 100% when achieved and validates payload", () => {
    expect(
      computeGoalProgressPct({
        goalType: "custom",
        currentValue: 10,
        targetValue: 25,
        status: "achieved",
      })
    ).toBe(100);

    const parsed = createGoalSchema.safeParse({
      goalType: "dumbbell_weight",
      title: "Upgrade to 10 kg dumbbells",
      startValue: 5,
      currentValue: 7.5,
      targetValue: 10,
      unit: "kg",
      deadline: "2027-03-01",
    });
    expect(parsed.success).toBe(true);
  });
});
