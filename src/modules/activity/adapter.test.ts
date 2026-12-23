import { describe, expect, it } from "vitest";
import { resolveStepWrite } from "./adapter";

describe("resolveStepWrite", () => {
  it("always accepts manual entries and marks is_manual_override = true", () => {
    const decision = resolveStepWrite({
      incomingSteps: 8400,
      incomingSource: "manual",
      existing: { steps: 5000, source: "google_health", is_manual_override: false },
    });

    expect(decision.shouldWrite).toBe(true);
    expect(decision.steps).toBe(8400);
    expect(decision.source).toBe("manual");
    expect(decision.is_manual_override).toBe(true);
  });

  it("preserves manual override when Google Health sync runs later", () => {
    const decision = resolveStepWrite({
      incomingSteps: 4200,
      incomingSource: "google_health",
      existing: { steps: 9100, source: "manual", is_manual_override: true },
    });

    expect(decision.shouldWrite).toBe(false);
    expect(decision.reason).toBe("manual_override_preserved");
    expect(decision.steps).toBe(9100);
    expect(decision.source).toBe("manual");
  });

  it("writes Google Health steps when no manual override exists", () => {
    const decision = resolveStepWrite({
      incomingSteps: 7650,
      incomingSource: "google_health",
      existing: null,
    });

    expect(decision.shouldWrite).toBe(true);
    expect(decision.steps).toBe(7650);
    expect(decision.source).toBe("google_health");
    expect(decision.is_manual_override).toBe(false);
  });
});
