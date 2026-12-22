export interface DailyHabitInputs {
  mealsLoggedCount: number;
  proteinConsumedG: number;
  proteinTargetG: number;
  stepsToday: number;
  stepsTarget: number;
  waterMl: number;
  waterTargetMl?: number;
  sleepMinutes: number;
  workoutDone: boolean;
}

/**
 * Computes a balanced, forgiving 0-100 daily completion score.
 * Weights:
 *   - Meals logged (>= 2): 20 pts
 *   - Protein progress:    20 pts
 *   - Steps progress:      20 pts
 *   - Hydration progress:  15 pts
 *   - Sleep logged (>=6h): 10 pts
 *   - Workout completed:   15 pts
 */
export function computeDailyCompletion(input: DailyHabitInputs): number {
  const waterTarget = input.waterTargetMl ?? 2500;

  const mealsScore = Math.min(1, input.mealsLoggedCount / 3) * 20;
  const proteinScore =
    input.proteinTargetG > 0
      ? Math.min(1, input.proteinConsumedG / input.proteinTargetG) * 20
      : 0;
  const stepsScore =
    input.stepsTarget > 0 ? Math.min(1, input.stepsToday / input.stepsTarget) * 20 : 0;
  const waterScore = waterTarget > 0 ? Math.min(1, input.waterMl / waterTarget) * 15 : 0;
  const sleepScore =
    input.sleepMinutes <= 0 ? 0 : input.sleepMinutes >= 360 ? 10 : Math.min(10, (input.sleepMinutes / 360) * 10);
  const workoutScore = input.workoutDone ? 15 : 0;

  return Math.round(
    Math.min(100, mealsScore + proteinScore + stepsScore + waterScore + sleepScore + workoutScore)
  );
}

/**
 * Counts consecutive active days (>= 50% completion or logged activity)
 * walking backward from today in the user's local timezone.
 */
export function computeConsistencyStreak(
  dailyScores: Array<{ localDate: string; score: number }>,
  today: string,
  threshold = 45
): number {
  const scoreByDate = new Map<string, number>();
  dailyScores.forEach((d) => scoreByDate.set(d.localDate, d.score));

  let streak = 0;
  const [y, m, d] = today.split("-").map((v) => Number.parseInt(v, 10));
  const cursor = new Date(Date.UTC(y, (m || 1) - 1, d || 1));

  // If today is still in progress (< threshold), allow streak to count from yesterday
  const fmt = (dt: Date) =>
    `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
      dt.getUTCDate()
    ).padStart(2, "0")}`;

  if ((scoreByDate.get(today) ?? 0) < threshold) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  for (let i = 0; i < 365; i += 1) {
    const key = fmt(cursor);
    if ((scoreByDate.get(key) ?? 0) >= threshold) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}
