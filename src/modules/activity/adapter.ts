export type ActivitySource = "manual" | "google_health";

export interface ExistingActivityRow {
  steps: number;
  source: ActivitySource;
  is_manual_override: boolean;
}

export interface StepWriteDecision {
  shouldWrite: boolean;
  reason: "created" | "updated" | "manual_override_preserved";
  steps: number;
  distance_m: number;
  active_minutes: number;
  source: ActivitySource;
  is_manual_override: boolean;
}

/**
 * Pure precedence resolver guaranteeing zero double-counting between
 * manual step logs and optional Google Health API v4 syncs.
 */
export function resolveStepWrite(params: {
  incomingSteps: number;
  incomingSource: ActivitySource;
  existing?: ExistingActivityRow | null;
}): StepWriteDecision {
  const safeSteps = Math.max(0, Math.min(150000, Math.round(params.incomingSteps)));
  const distance_m = Math.round(safeSteps * 0.72);
  const active_minutes = Math.round(safeSteps / 100);

  if (params.incomingSource === "google_health" && params.existing?.is_manual_override) {
    return {
      shouldWrite: false,
      reason: "manual_override_preserved",
      steps: params.existing.steps,
      distance_m: Math.round(params.existing.steps * 0.72),
      active_minutes: Math.round(params.existing.steps / 100),
      source: "manual",
      is_manual_override: true,
    };
  }

  return {
    shouldWrite: true,
    reason: params.existing ? "updated" : "created",
    steps: safeSteps,
    distance_m,
    active_minutes,
    source: params.incomingSource,
    is_manual_override: params.incomingSource === "manual",
  };
}
