import { describe, expect, it } from "vitest";
import { classifyClientRisk } from "./insights";

describe("classifyClientRisk", () => {
  it("flags low adherence clients as at_risk", () => {
    expect(
      classifyClientRisk({ avgCompletion7d: 25, missedWorkouts: true, plateauFlag: false })
    ).toBe("at_risk");
  });

  it("flags missed workouts or plateau as needs_nudge", () => {
    expect(
      classifyClientRisk({ avgCompletion7d: 75, missedWorkouts: true, plateauFlag: false })
    ).toBe("needs_nudge");
    expect(
      classifyClientRisk({ avgCompletion7d: 82, missedWorkouts: false, plateauFlag: true })
    ).toBe("needs_nudge");
  });

  it("marks consistent clients as on_track", () => {
    expect(
      classifyClientRisk({ avgCompletion7d: 85, missedWorkouts: false, plateauFlag: false })
    ).toBe("on_track");
  });
});
