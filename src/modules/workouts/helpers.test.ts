import { describe, it, expect } from "vitest";
import {
  calculateSessionVolume,
  estimate1RM,
  matchesEquipment,
  rankCompatibleAlternatives,
} from "@/modules/workouts/helpers";

describe("workout helpers", () => {
  it("matches bodyweight and user-owned equipment accurately", () => {
    expect(matchesEquipment(["bodyweight"], [])).toBe(true);
    expect(matchesEquipment(["dumbbells_5kg"], ["dumbbells_5kg"])).toBe(true);
    expect(matchesEquipment(["barbell"], ["bodyweight", "dumbbells_5kg"])).toBe(false);
  });

  it("ranks compatible home alternatives ahead of gym-only movements", () => {
    const ranked = rankCompatibleAlternatives(
      [
        { id: "1", name: "Machine Chest Press", movement_pattern: "h_push", equipment: ["machines"] },
        { id: "2", name: "Push-Ups", movement_pattern: "h_push", equipment: ["bodyweight"] },
        { id: "3", name: "DB Floor Press", movement_pattern: "h_push", equipment: ["dumbbells_5kg"] },
      ],
      ["bodyweight", "dumbbells_5kg"]
    );
    expect(ranked[0].compatible).toBe(true);
    expect(ranked[1].compatible).toBe(true);
    expect(ranked[2].compatible).toBe(false);
    expect(ranked[2].name).toBe("Machine Chest Press");
  });

  it("calculates Epley 1RM and session volume", () => {
    expect(estimate1RM(60, 1)).toBe(60);
    expect(estimate1RM(60, 10)).toBe(80);
    expect(
      calculateSessionVolume([
        { reps: 10, weight_kg: 10 },
        { reps: 12, weight_kg: 5 },
      ])
    ).toBe(160);
  });
});
