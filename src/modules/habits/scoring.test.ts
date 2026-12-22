import { describe, it, expect } from "vitest";
import { computeConsistencyStreak, computeDailyCompletion } from "@/modules/habits/scoring";

describe("habit scoring", () => {
  it("calculates balanced daily completion percentage", () => {
    expect(
      computeDailyCompletion({
        mealsLoggedCount: 3,
        proteinConsumedG: 110,
        proteinTargetG: 110,
        stepsToday: 8500,
        stepsTarget: 8000,
        waterMl: 2600,
        sleepMinutes: 420,
        workoutDone: true,
      })
    ).toBe(100);

    expect(
      computeDailyCompletion({
        mealsLoggedCount: 0,
        proteinConsumedG: 0,
        proteinTargetG: 110,
        stepsToday: 0,
        stepsTarget: 8000,
        waterMl: 0,
        sleepMinutes: 0,
        workoutDone: false,
      })
    ).toBe(0);
  });

  it("counts consistency streaks forgivingly if today is still in progress", () => {
    const scores = [
      { localDate: "2026-12-22", score: 15 }, // today just started
      { localDate: "2026-12-21", score: 75 },
      { localDate: "2026-12-20", score: 60 },
      { localDate: "2026-12-19", score: 50 },
      { localDate: "2026-12-18", score: 20 },
    ];
    expect(computeConsistencyStreak(scores, "2026-12-22")).toBe(3);
  });
});
