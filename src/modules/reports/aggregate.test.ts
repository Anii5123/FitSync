import { describe, expect, it } from "vitest";
import { buildPeriodReport, shiftDateString } from "./aggregate";

describe("shiftDateString", () => {
  it("shifts dates safely across month and year boundaries", () => {
    expect(shiftDateString("2026-12-23", -6)).toBe("2026-12-17");
    expect(shiftDateString("2026-01-03", -6)).toBe("2025-12-28");
    expect(shiftDateString("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("buildPeriodReport", () => {
  it("returns safe defaults when period has no logs", () => {
    const report = buildPeriodReport({
      startDate: "2026-12-17",
      endDate: "2026-12-23",
      periodDays: 7,
      dailyStepsTarget: 8000,
      workoutsPerWeekTarget: 4,
      activityLogs: [],
      sleepLogs: [],
      hydrationLogs: [],
      workoutSessions: [],
      mealLogs: [],
      dailySummaries: [],
      weightLogs: [],
      waistLogs: [],
    });

    expect(report.avgSteps).toBe(0);
    expect(report.workoutsCompleted).toBe(0);
    expect(report.avgSleepHours).toBeNull();
    expect(report.weightDeltaKg).toBeNull();
    expect(report.highlights.length).toBeGreaterThan(0);
  });

  it("computes averages, adherence, and body deltas accurately", () => {
    const report = buildPeriodReport({
      startDate: "2026-12-17",
      endDate: "2026-12-23",
      periodDays: 7,
      dailyStepsTarget: 8000,
      workoutsPerWeekTarget: 4,
      activityLogs: [
        { local_date: "2026-12-20", steps: 8000 },
        { local_date: "2026-12-21", steps: 10000 },
      ],
      sleepLogs: [
        { sleep_date: "2026-12-20", sleep_minutes: 420 },
        { sleep_date: "2026-12-21", sleep_minutes: 480 },
      ],
      hydrationLogs: [
        { local_date: "2026-12-20", water_ml: 1000 },
        { local_date: "2026-12-20", water_ml: 1500 },
        { local_date: "2026-12-21", water_ml: 2000 },
      ],
      workoutSessions: [
        { local_date: "2026-12-18", completed_at: "2026-12-18T10:00:00Z" },
        { local_date: "2026-12-20", completed_at: "2026-12-20T10:00:00Z" },
        { local_date: "2026-12-22", completed_at: null },
      ],
      mealLogs: [
        { local_date: "2026-12-20", status: "completed" },
        { local_date: "2026-12-20", status: "adjusted" },
        { local_date: "2026-12-20", status: "skipped" },
        { local_date: "2026-12-20", status: "completed" },
        { local_date: "2026-12-21", status: "planned" },
      ],
      dailySummaries: [
        { local_date: "2026-12-20", completion_pct: 80, calories_in: 1700, protein_in: 100 },
        { local_date: "2026-12-21", completion_pct: 90, calories_in: 1900, protein_in: 120 },
      ],
      weightLogs: [
        { local_date: "2026-12-17", weight_kg: 70.0 },
        { local_date: "2026-12-23", weight_kg: 69.3 },
      ],
      waistLogs: [
        { local_date: "2026-12-17", value_cm: 88.0 },
        { local_date: "2026-12-23", value_cm: 87.2 },
      ],
    });

    expect(report.totalSteps).toBe(18000);
    expect(report.avgSteps).toBe(9000);
    expect(report.workoutsCompleted).toBe(2);
    expect(report.avgSleepHours).toBe(7.5);
    expect(report.avgWaterMl).toBe(2250);
    expect(report.mealAdherencePct).toBe(75);
    expect(report.avgCalories).toBe(1800);
    expect(report.avgProteinG).toBe(110);
    expect(report.avgCompletionPct).toBe(85);
    expect(report.weightDeltaKg).toBe(-0.7);
    expect(report.waistDeltaCm).toBe(-0.8);
  });
});
