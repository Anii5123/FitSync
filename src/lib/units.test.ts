import { describe, it, expect } from "vitest";
import {
  cmToIn,
  inToCm,
  kgToLb,
  lbToKg,
  toCanonicalLengthCm,
  toCanonicalWeightKg,
  formatWeight,
  formatLength,
  normalizeUnitPrefs,
} from "@/lib/units";

describe("unit conversions", () => {
  it("converts weight accurately between kg and lb", () => {
    expect(kgToLb(69.5)).toBeCloseTo(153.2, 1);
    expect(lbToKg(153.2)).toBeCloseTo(69.5, 1);
    expect(toCanonicalWeightKg(69.5, "kg")).toBe(69.5);
    expect(toCanonicalWeightKg(150, "lb")).toBeCloseTo(68.04, 2);
  });

  it("converts body measurements accurately between cm and in", () => {
    expect(inToCm(35)).toBeCloseTo(88.9, 1);
    expect(cmToIn(88.9)).toBeCloseTo(35, 1);
    expect(toCanonicalLengthCm(158, "cm")).toBe(158);
    expect(toCanonicalLengthCm(35, "in")).toBeCloseTo(88.9, 1);
  });

  it("formats dual Indian preferences cleanly (cm height, in waist, kg weight)", () => {
    expect(formatWeight(69.5, "kg")).toBe("69.5 kg");
    expect(formatLength(158, "cm")).toBe("158 cm");
    expect(formatLength(88.9, "in")).toBe("35 in");
  });

  it("falls back to safe defaults for unknown unit prefs", () => {
    expect(normalizeUnitPrefs(null)).toEqual({
      weight: "kg",
      height: "cm",
      circumference: "in",
      water: "ml",
    });
  });
});
