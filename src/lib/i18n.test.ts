import { describe, expect, it } from "vitest";
import { t } from "./i18n";

describe("i18n helper", () => {
  it("translates core nav keys in en, hi, and mr", () => {
    expect(t("dashboard", "en")).toBe("Dashboard");
    expect(t("nutrition", "hi")).toBe("आहार");
    expect(t("workouts", "mr")).toBe("व्यायाम");
  });

  it("falls back safely to English or raw key", () => {
    expect(t("unknown_key", "hi")).toBe("unknown_key");
  });
});
