import { z } from "zod";

export const GOAL_TYPES = [
  "target_weight",
  "daily_steps",
  "dumbbell_weight",
  "weekly_workouts",
  "waist_target",
  "daily_protein",
  "daily_sleep",
  "custom",
] as const;

export type ManagedGoalType = (typeof GOAL_TYPES)[number];

export type GoalStatus = "active" | "achieved" | "paused" | "cancelled";

export const GOAL_TYPE_META: Record<
  string,
  { label: string; defaultUnit: string; placeholderTitle: string; exampleTarget: number; lowerIsBetter?: boolean }
> = {
  target_weight: {
    label: "Target Weight",
    defaultUnit: "kg",
    placeholderTitle: "Reach target weight",
    exampleTarget: 62,
    lowerIsBetter: true,
  },
  daily_steps: {
    label: "Daily Steps",
    defaultUnit: "steps",
    placeholderTitle: "Walk 10,000 steps daily",
    exampleTarget: 10000,
  },
  dumbbell_weight: {
    label: "Dumbbell / Lift",
    defaultUnit: "kg",
    placeholderTitle: "Upgrade bicep curl dumbbells",
    exampleTarget: 10,
  },
  weekly_workouts: {
    label: "Weekly Workouts",
    defaultUnit: "workouts/wk",
    placeholderTitle: "Complete 5 workouts per week",
    exampleTarget: 5,
  },
  waist_target: {
    label: "Waist Target",
    defaultUnit: "in",
    placeholderTitle: "Reduce waist measurement",
    exampleTarget: 32,
    lowerIsBetter: true,
  },
  daily_protein: {
    label: "Daily Protein",
    defaultUnit: "g",
    placeholderTitle: "Hit daily protein goal",
    exampleTarget: 110,
  },
  daily_sleep: {
    label: "Daily Sleep",
    defaultUnit: "hrs",
    placeholderTitle: "Sleep 7.5 hours every night",
    exampleTarget: 7.5,
  },
  custom: {
    label: "Custom Goal",
    defaultUnit: "reps",
    placeholderTitle: "Do 25 push-ups in a row",
    exampleTarget: 25,
  },
};

export const createGoalSchema = z.object({
  goalType: z.enum(GOAL_TYPES).default("custom"),
  title: z.string().trim().min(2, "Enter a goal title (at least 2 chars).").max(80),
  startValue: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().min(0).max(500000).nullable()
  ),
  currentValue: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().min(0).max(500000).nullable()
  ),
  targetValue: z.coerce.number().positive("Target must be greater than 0.").max(500000),
  unit: z.string().trim().min(1, "Enter a unit.").max(20),
  deadline: z
    .string()
    .optional()
    .nullable()
    .transform((v) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)),
  notes: z.string().trim().max(240).optional().default(""),
});

export const updateGoalSchema = createGoalSchema.extend({
  id: z.string().uuid(),
  status: z.enum(["active", "achieved", "paused", "cancelled"]).default("active"),
});

/**
 * Computes 0–100% progress for both increasing goals (steps, dumbbells, reps)
 * and decreasing goals (weight loss, waist reduction).
 */
export function computeGoalProgressPct(params: {
  goalType: string;
  startValue?: number | null;
  currentValue?: number | null;
  targetValue: number;
  status?: string;
}): number {
  if (params.status === "achieved") return 100;
  const target = Number(params.targetValue);
  const current = params.currentValue === null || params.currentValue === undefined ? null : Number(params.currentValue);
  if (!Number.isFinite(target) || target <= 0 || current === null || !Number.isFinite(current)) {
    return 0;
  }

  const start =
    params.startValue === null || params.startValue === undefined
      ? null
      : Number(params.startValue);

  const meta = GOAL_TYPE_META[params.goalType];
  const isDecrease =
    Boolean(meta?.lowerIsBetter) && (start === null ? current > target : start > target);

  if (isDecrease || (start !== null && start > target)) {
    if (current <= target) return 100;
    if (start === null || start <= target) return 0;
    return Math.max(0, Math.min(100, Math.round(((start - current) / (start - target)) * 100)));
  }

  if (start !== null && target > start) {
    if (current >= target) return 100;
    return Math.max(0, Math.min(100, Math.round(((current - start) / (target - start)) * 100)));
  }

  return Math.max(0, Math.min(100, Math.round((current / target) * 100)));
}
