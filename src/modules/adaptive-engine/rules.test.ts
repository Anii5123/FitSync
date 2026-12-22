import { describe, it, expect } from "vitest";
import {
  buildMissedMealGuidance,
  compressWorkoutPlan,
  evaluateAdaptiveRules,
  suggestProteinFoods,
} from "@/modules/adaptive-engine/rules";
import type { AdaptiveContext } from "@/modules/adaptive-engine/types";

const baseCtx: AdaptiveContext = {
  localDate: "2026-12-22",
  localHour: 19,
  dietType: "vegetarian",
  allergies: [],
  availableEquipment: ["bodyweight", "dumbbells_5kg"],
  meals: [{ mealType: "breakfast", status: "completed" }],
  proteinConsumedG: 90,
  proteinTargetG: 110,
  stepsToday: 6500,
  stepsTarget: 8000,
  lastSleepMinutes: 420,
  weightLogs: [],
};

describe("adaptive rule engine", () => {
  it("handles missed breakfast safely without doubling meals or starvation", () => {
    const recs = evaluateAdaptiveRules({
      ...baseCtx,
      meals: [{ mealType: "breakfast", status: "skipped" }],
    });
    const missed = recs.find((r) => r.ruleCode === "MISSED_MEAL");
    expect(missed).toBeDefined();
    expect(missed?.requiresApproval).toBe(true);
    expect(missed?.explanation.toLowerCase()).toContain("instead of doubling");
    const guidance = buildMissedMealGuidance("breakfast", "skipped");
    expect(guidance.policy).toBe("no_starvation_no_doubling");
  });

  it("filters evening protein suggestions by diet type AND allergies", () => {
    const vegNoDairy = suggestProteinFoods("vegetarian", ["Dairy / Lactose"]);
    expect(vegNoDairy.every((s) => s.diet === "vegetarian")).toBe(true);
    expect(vegNoDairy.some((s) => s.tags.includes("dairy"))).toBe(false);

    const recs = evaluateAdaptiveRules({
      ...baseCtx,
      proteinConsumedG: 35,
      proteinTargetG: 110,
      allergies: ["Dairy / Lactose"],
    });
    expect(recs.some((r) => r.ruleCode === "LOW_PROTEIN")).toBe(true);
  });

  it("returns a balanced veg + egg + non-veg mix for mixed diet preference", () => {
    const mixed = suggestProteinFoods("mixed", []);
    expect(mixed.length).toBe(3);
    expect(mixed.some((s) => s.diet === "vegetarian")).toBe(true);
    expect(mixed.some((s) => s.diet === "eggetarian")).toBe(true);
    expect(mixed.some((s) => s.diet === "non_vegetarian")).toBe(true);
  });

  it("compresses 60-min workout to 25-min prioritizing compound lifts", () => {
    const result = compressWorkoutPlan(
      [
        { exerciseId: "1", name: "DB Goblet Squat", isCompound: true, targetSets: 4, targetReps: "12", restSeconds: 90, equipment: ["dumbbells_5kg"] },
        { exerciseId: "2", name: "DB Floor Press", isCompound: true, targetSets: 3, targetReps: "12", restSeconds: 90, equipment: ["dumbbells_5kg"] },
        { exerciseId: "3", name: "DB Row", isCompound: true, targetSets: 3, targetReps: "12", restSeconds: 75, equipment: ["dumbbells_5kg"] },
        { exerciseId: "4", name: "DB Bicep Curl", isCompound: false, targetSets: 3, targetReps: "12", restSeconds: 60, equipment: ["dumbbells_5kg"] },
        { exerciseId: "5", name: "DB Lateral Raise", isCompound: false, targetSets: 3, targetReps: "15", restSeconds: 60, equipment: ["dumbbells_5kg"] },
        { exerciseId: "6", name: "Plank", isCompound: false, targetSets: 3, targetReps: "45s", restSeconds: 45, equipment: ["bodyweight"] },
      ],
      60,
      25
    );
    expect(result.keptExercises.length).toBe(4);
    expect(result.keptExercises.slice(0, 3).every((e) => e.isCompound)).toBe(true);
    expect(result.droppedExercises.length).toBe(2);
    expect(result.keptExercises[0].adaptedSets).toBe(2);
  });

  it("flags poor sleep, low steps (no debt), equipment mismatch, and plateau (no calorie cut)", () => {
    const recs = evaluateAdaptiveRules({
      ...baseCtx,
      lastSleepMinutes: 300,
      stepsToday: 2500,
      plannedWorkoutExercises: [
        { exerciseId: "b", name: "Barbell Bench Press", isCompound: true, targetSets: 4, targetReps: "8", restSeconds: 120, equipment: ["barbell"] },
      ],
      weightLogs: [
        { localDate: "2026-12-01", weightKg: 69.5 },
        { localDate: "2026-12-06", weightKg: 69.4 },
        { localDate: "2026-12-12", weightKg: 69.5 },
        { localDate: "2026-12-20", weightKg: 69.4 },
      ],
    });
    const codes = recs.map((r) => r.ruleCode);
    expect(codes).toContain("POOR_SLEEP");
    expect(codes).toContain("LOW_STEPS");
    expect(codes).toContain("EQUIPMENT_SWAP");
    expect(codes).toContain("WEIGHT_PLATEAU");

    const plateau = recs.find((r) => r.ruleCode === "WEIGHT_PLATEAU");
    expect((plateau?.proposedAction as { autoCutCalories?: boolean }).autoCutCalories).toBe(false);
  });
});
