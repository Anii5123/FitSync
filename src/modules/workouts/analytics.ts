import { estimate1RM } from "@/modules/workouts/helpers";

export interface HistoricalSetInput {
  localDate: string;
  movementPattern: string;
  reps: number;
  weightKg: number;
}

export interface PatternPoint {
  date: string;
  best1RMKg: number;
  topReps: number;
}

/**
 * Aggregates workout sets by movement pattern and date, tracking the best
 * estimated 1RM (Epley formula) per session date so Gym <-> Home progressions
 * stay comparable across exercise variations.
 */
export function buildStrengthProgressionByPattern(
  sets: HistoricalSetInput[]
): Record<string, PatternPoint[]> {
  const byPattern = new Map<string, Map<string, PatternPoint>>();

  for (const s of sets) {
    const pattern = s.movementPattern || "core";
    if (!byPattern.has(pattern)) byPattern.set(pattern, new Map());
    const dateMap = byPattern.get(pattern)!;

    const est = estimate1RM(Number(s.weightKg), Number(s.reps));
    const current = dateMap.get(s.localDate);

    if (
      !current ||
      est > current.best1RMKg ||
      (est === current.best1RMKg && s.reps > current.topReps)
    ) {
      dateMap.set(s.localDate, {
        date: s.localDate,
        best1RMKg: est,
        topReps: Number(s.reps),
      });
    }
  }

  const out: Record<string, PatternPoint[]> = {};
  for (const [pattern, dateMap] of byPattern.entries()) {
    out[pattern] = [...dateMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  return out;
}

export function buildMeasurementSeries(
  rows: Array<{ measurement_type: string; value_cm: number; local_date: string }>,
  type: string
): Array<{ date: string; valueCm: number }> {
  const latestPerDate = new Map<string, number>();
  for (const r of rows) {
    if (r.measurement_type !== type) continue;
    if (!latestPerDate.has(r.local_date)) {
      latestPerDate.set(r.local_date, Number(r.value_cm));
    }
  }
  return [...latestPerDate.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, valueCm]) => ({ date, valueCm }));
}
