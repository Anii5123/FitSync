export type DayMode = "normal" | "travel" | "busy" | "wfh";

export interface DayModeConfig {
  value: DayMode;
  label: string;
  shortLabel: string;
  tip: string;
  suggestedWorkoutMinutes: number | null;
  portableSnacks?: string[];
  ctaLabel?: string;
  ctaHref?: string;
}

export const DAY_MODES: DayModeConfig[] = [
  {
    value: "normal",
    label: "Normal Day",
    shortLabel: "Normal",
    tip: "Stick to your planned meals and full workout schedule today.",
    suggestedWorkoutMinutes: null,
  },
  {
    value: "travel",
    label: "Travel / Commute",
    shortLabel: "Travel",
    tip: "Flexible meal windows — carry portable protein so long transit doesn't lead to skipping meals.",
    suggestedWorkoutMinutes: 25,
    portableSnacks: ["Roasted chana", "Banana / apple", "Boiled eggs or sattu/whey"],
    ctaLabel: "Open Meal Helper →",
    ctaHref: "/coach",
  },
  {
    value: "busy",
    label: "Busy Office",
    shortLabel: "Busy",
    tip: "Short on time? Switch to a 25-min compound workout and keep lunch simple (1-tap combo).",
    suggestedWorkoutMinutes: 25,
    ctaLabel: "Compress workout to 25m →",
    ctaHref: "/coach",
  },
  {
    value: "wfh",
    label: "WFH / Flexible",
    shortLabel: "WFH",
    tip: "Home rhythm is great for meal consistency — add two short 10-min walks to hit your step goal.",
    suggestedWorkoutMinutes: null,
  },
];

export function isValidDayMode(val: unknown): val is DayMode {
  return val === "normal" || val === "travel" || val === "busy" || val === "wfh";
}

export function getDayModeConfig(mode: unknown): DayModeConfig {
  const safeMode: DayMode = isValidDayMode(mode) ? mode : "normal";
  return DAY_MODES.find((m) => m.value === safeMode) ?? DAY_MODES[0];
}
