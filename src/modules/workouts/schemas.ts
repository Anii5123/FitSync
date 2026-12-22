import { z } from "zod";

export const MOVEMENT_PATTERNS = [
  { value: "all", label: "All Patterns" },
  { value: "h_push", label: "Horizontal Push" },
  { value: "v_push", label: "Vertical Push" },
  { value: "h_pull", label: "Horizontal Pull" },
  { value: "v_pull", label: "Vertical Pull" },
  { value: "squat", label: "Squat" },
  { value: "hinge", label: "Hinge" },
  { value: "core", label: "Core" },
  { value: "carry", label: "Carry" },
  { value: "cardio", label: "Conditioning" },
] as const;

export type MovementPattern = Exclude<(typeof MOVEMENT_PATTERNS)[number]["value"], "all">;

export const MUSCLE_GROUPS = [
  "all",
  "chest",
  "back",
  "shoulders",
  "legs",
  "glutes_hamstrings",
  "arms",
  "core",
  "full_body",
] as const;

export const HOME_EQUIPMENT = [
  "bodyweight",
  "dumbbells_5kg",
  "adjustable_dumbbells",
  "resistance_bands",
  "pullup_bar",
  "backpack",
];

export const GYM_EQUIPMENT = [
  "barbell",
  "machines",
  "cables",
  "adjustable_dumbbells",
  "pullup_bar",
  "bodyweight",
];

export const logSetSchema = z.object({
  sessionId: z.string().uuid(),
  exerciseId: z.string().uuid().nullable().optional(),
  exerciseName: z.string().min(1),
  movementPattern: z.string().min(1),
  setNumber: z.coerce.number().int().min(1).max(50),
  reps: z.coerce.number().int().min(1).max(500),
  weightValue: z.coerce.number().min(0).max(1200).default(0),
  weightUnit: z.enum(["kg", "lb"]).default("kg"),
  rpe: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .transform((v) => {
      if (v === "" || v === null || v === undefined) return null;
      const n = Number(v);
      return Number.isFinite(n) && n >= 1 && n <= 10 ? n : null;
    }),
});

export const starterPlanSchema = z.object({
  template: z.enum(["home_full_body_3", "home_dumbbells_4", "gym_upper_lower_4"]),
});

export const addWorkoutExerciseSchema = z.object({
  workoutDayId: z.string().uuid(),
  exerciseId: z.string().uuid(),
  targetSets: z.coerce.number().int().min(1).max(10).default(3),
  targetReps: z.string().trim().min(1).max(20).default("8-12"),
  restSeconds: z.coerce.number().int().min(15).max(300).default(75),
});
