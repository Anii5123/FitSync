import { describe, it, expect } from "vitest";
import { buildDefaultSharingRows, SHARING_OPTIONS } from "@/modules/buddies/privacy";

describe("buddy privacy defaults", () => {
  it("locks all sensitive health & body metrics private (false) by default", () => {
    const rows = buildDefaultSharingRows("user-a", "user-b");
    const byKey = new Map(rows.map((r) => [r.data_type, r.is_enabled]));

    expect(byKey.get("weight")).toBe(false);
    expect(byKey.get("waist")).toBe(false);
    expect(byKey.get("calories")).toBe(false);
    expect(byKey.get("photos")).toBe(false);
  });

  it("enables low-sensitivity accountability metrics by default", () => {
    const rows = buildDefaultSharingRows("user-a", "user-b");
    const byKey = new Map(rows.map((r) => [r.data_type, r.is_enabled]));

    expect(byKey.get("steps")).toBe(true);
    expect(byKey.get("workouts_done")).toBe(true);
    expect(byKey.get("workout_streak")).toBe(true);
    expect(rows.length).toBe(SHARING_OPTIONS.length);
  });
});
