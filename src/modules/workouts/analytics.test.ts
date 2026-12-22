import { describe, it, expect } from "vitest";
import {
  buildMeasurementSeries,
  buildStrengthProgressionByPattern,
} from "@/modules/workouts/analytics";

describe("strength & measurement analytics", () => {
  it("groups sets by movement pattern and keeps best Epley 1RM per date", () => {
    const out = buildStrengthProgressionByPattern([
      { localDate: "2026-12-20", movementPattern: "h_push", reps: 8, weightKg: 40 },
      { localDate: "2026-12-20", movementPattern: "h_push", reps: 10, weightKg: 60 },
      { localDate: "2026-12-22", movementPattern: "h_push", reps: 10, weightKg: 65 },
      { localDate: "2026-12-22", movementPattern: "squat", reps: 12, weightKg: 10 },
    ]);

    expect(out.h_push.length).toBe(2);
    expect(out.h_push[0].best1RMKg).toBe(80);
    expect(out.h_push[1].best1RMKg).toBeCloseTo(86.7, 1);
    expect(out.squat.length).toBe(1);
  });

  it("builds ascending measurement series per body part", () => {
    const series = buildMeasurementSeries(
      [
        { measurement_type: "waist", value_cm: 88, local_date: "2026-12-22" },
        { measurement_type: "chest", value_cm: 95, local_date: "2026-12-22" },
        { measurement_type: "waist", value_cm: 90, local_date: "2026-12-10" },
      ],
      "waist"
    );
    expect(series).toEqual([
      { date: "2026-12-10", valueCm: 90 },
      { date: "2026-12-22", valueCm: 88 },
    ]);
  });
});
