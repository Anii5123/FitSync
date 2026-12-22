import { describe, it, expect } from "vitest";
import { getDayModeConfig, isValidDayMode } from "@/modules/habits/day-mode";

describe("day mode helpers", () => {
  it("validates allowed day modes and safely defaults unknown values", () => {
    expect(isValidDayMode("travel")).toBe(true);
    expect(isValidDayMode("busy")).toBe(true);
    expect(isValidDayMode("unknown")).toBe(false);
    expect(getDayModeConfig("invalid").value).toBe("normal");
  });

  it("returns 25-min workout suggestion for busy and travel days", () => {
    expect(getDayModeConfig("busy").suggestedWorkoutMinutes).toBe(25);
    expect(getDayModeConfig("travel").suggestedWorkoutMinutes).toBe(25);
    expect(getDayModeConfig("travel").portableSnacks?.length).toBeGreaterThan(0);
    expect(getDayModeConfig("wfh").suggestedWorkoutMinutes).toBeNull();
  });
});
