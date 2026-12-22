import { describe, it, expect } from "vitest";
import { getLocalDateString, getLocalHour, isValidTimezone } from "@/lib/dates";

describe("timezone-aware date helpers", () => {
  it("evaluates IST local date correctly around UTC midnight", () => {
    // 2026-12-22 20:30 UTC is already 2026-12-23 02:00 IST (+05:30)
    const lateUtc = new Date("2026-12-22T20:30:00Z");
    expect(getLocalDateString(lateUtc, "UTC")).toBe("2026-12-22");
    expect(getLocalDateString(lateUtc, "Asia/Kolkata")).toBe("2026-12-23");
    expect(getLocalHour(lateUtc, "Asia/Kolkata")).toBe(2);
  });

  it("validates IANA timezones safely", () => {
    expect(isValidTimezone("Asia/Kolkata")).toBe(true);
    expect(isValidTimezone("Mars/Olympus_Mons")).toBe(false);
    // Invalid timezone falls back to Asia/Kolkata
    const d = new Date("2026-12-22T20:30:00Z");
    expect(getLocalDateString(d, "Invalid/TZ")).toBe("2026-12-23");
  });
});
