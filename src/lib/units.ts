export type WeightUnit = "kg" | "lb";
export type LengthUnit = "cm" | "in";

export interface UnitPreferences {
  weight: WeightUnit;
  height: LengthUnit;
  circumference: LengthUnit;
  water: "ml" | "oz";
}

export const DEFAULT_UNIT_PREFS: UnitPreferences = {
  weight: "kg",
  height: "cm",
  circumference: "in",
  water: "ml",
};

const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;

export function roundTo(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function kgToLb(kg: number): number {
  return roundTo(kg / KG_PER_LB, 1);
}

export function lbToKg(lb: number): number {
  return roundTo(lb * KG_PER_LB, 2);
}

export function cmToIn(cm: number): number {
  return roundTo(cm / CM_PER_IN, 1);
}

export function inToCm(inches: number): number {
  return roundTo(inches * CM_PER_IN, 2);
}

export function toCanonicalWeightKg(value: number, unit: WeightUnit): number {
  return unit === "lb" ? lbToKg(value) : roundTo(value, 2);
}

export function toCanonicalLengthCm(value: number, unit: LengthUnit): number {
  return unit === "in" ? inToCm(value) : roundTo(value, 2);
}

export function displayWeightValue(kg: number, unit: WeightUnit): number {
  return unit === "lb" ? kgToLb(kg) : roundTo(kg, 1);
}

export function displayLengthValue(cm: number, unit: LengthUnit): number {
  return unit === "in" ? cmToIn(cm) : roundTo(cm, 1);
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  return `${displayWeightValue(kg, unit)} ${unit}`;
}

export function formatLength(cm: number, unit: LengthUnit): string {
  return `${displayLengthValue(cm, unit)} ${unit}`;
}

export function normalizeUnitPrefs(raw: unknown): UnitPreferences {
  if (!raw || typeof raw !== "object") return DEFAULT_UNIT_PREFS;
  const r = raw as Record<string, unknown>;
  return {
    weight: r.weight === "lb" ? "lb" : "kg",
    height: r.height === "in" ? "in" : "cm",
    circumference: r.circumference === "cm" ? "cm" : "in",
    water: r.water === "oz" ? "oz" : "ml",
  };
}
