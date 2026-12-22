import { describe, it, expect } from "vitest";
import {
  addDaysToLocalDate,
  CHALLENGE_TEMPLATES,
  computeBadges,
  generateInviteCode,
} from "@/modules/challenges/templates";

describe("challenge templates & badges", () => {
  it("provides only healthy, sustainable challenge templates", () => {
    expect(CHALLENGE_TEMPLATES.length).toBe(3);
    expect(CHALLENGE_TEMPLATES.every((t) => t.targetValue > 0)).toBe(true);
    expect(CHALLENGE_TEMPLATES.map((t) => t.unit)).toEqual(["steps", "workouts", "days"]);
  });

  it("computes earned badges cleanly from user activity stats", () => {
    const badges = computeBadges({
      workoutsCompleted: 3,
      maxStepsDay: 11200,
      streakDays: 2,
      acceptedBuddies: 1,
      challengesCompleted: 0,
    });
    const byId = new Map(badges.map((b) => [b.id, b.earned]));
    expect(byId.get("first_workout")).toBe(true);
    expect(byId.get("steps_10k")).toBe(true);
    expect(byId.get("first_buddy")).toBe(true);
    expect(byId.get("streak_5")).toBe(false);
    expect(byId.get("challenge_done")).toBe(false);
  });

  it("adds days to local dates and generates safe 8-char invite codes", () => {
    expect(addDaysToLocalDate("2026-12-28", 6)).toBe("2027-01-03");
    const code = generateInviteCode();
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
});
