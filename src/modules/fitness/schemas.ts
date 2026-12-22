import { z } from "zod";

export const GOAL_OPTIONS = [
  { value: "fat_loss", label: "Fat Loss", desc: "Sustainable deficit while keeping strength" },
  { value: "muscle_gain", label: "Muscle Gain", desc: "Lean surplus & progressive overload" },
  { value: "recomposition", label: "Body Recomposition", desc: "Lose fat & build muscle steadily" },
  { value: "maintenance", label: "Maintenance", desc: "Stay consistent, healthy & strong" },
] as const;

export const ACTIVITY_OPTIONS = [
  { value: "sedentary", label: "Sedentary", desc: "Desk job, minimal movement" },
  { value: "light", label: "Lightly Active", desc: "Light walks 1–3 days/week" },
  { value: "moderate", label: "Moderately Active", desc: "Workouts or walks 3–5 days/week" },
  { value: "active", label: "Active", desc: "Hard training 5–6 days/week" },
  { value: "very_active", label: "Very Active", desc: "Physical job + daily training" },
] as const;

export const EXPERIENCE_OPTIONS = [
  { value: "beginner", label: "Beginner", desc: "< 6 months consistent training" },
  { value: "intermediate", label: "Intermediate", desc: "6 months – 2 years training" },
  { value: "advanced", label: "Advanced", desc: "2+ years structured training" },
] as const;

export const LOCATION_OPTIONS = [
  { value: "home", label: "Home" },
  { value: "gym", label: "Gym" },
  { value: "both", label: "Both (Home + Gym)" },
] as const;

export const EQUIPMENT_OPTIONS = [
  { value: "bodyweight", label: "Bodyweight Only" },
  { value: "dumbbells_5kg", label: "5 kg Dumbbells" },
  { value: "adjustable_dumbbells", label: "Adjustable Dumbbells" },
  { value: "resistance_bands", label: "Resistance Bands" },
  { value: "pullup_bar", label: "Pull-up Bar" },
  { value: "backpack", label: "Weighted Backpack" },
  { value: "barbell", label: "Barbell & Plates" },
  { value: "machines", label: "Gym Machines" },
  { value: "cables", label: "Cable Station" },
] as const;

export const DIET_OPTIONS = [
  { value: "mixed", label: "Mixed / Flexible", desc: "Veg & non-veg days each week" },
  { value: "vegetarian", label: "Vegetarian", desc: "Plant + dairy meals" },
  { value: "eggetarian", label: "Eggetarian", desc: "Veg + eggs" },
  { value: "non_vegetarian", label: "Non-Vegetarian", desc: "Includes chicken, fish & eggs" },
] as const;

export const ALLERGY_OPTIONS = [
  "Dairy / Lactose",
  "Peanuts",
  "Tree Nuts",
  "Gluten",
  "Soy",
  "Eggs",
  "Shellfish",
] as const;

export const MEASUREMENT_TYPES = [
  { value: "waist", label: "Waist" },
  { value: "chest", label: "Chest" },
  { value: "hips", label: "Hips" },
  { value: "biceps", label: "Biceps" },
  { value: "forearms", label: "Forearms" },
  { value: "thighs", label: "Thighs" },
  { value: "neck", label: "Neck" },
] as const;

export type MeasurementType = (typeof MEASUREMENT_TYPES)[number]["value"];

const optionalPositiveNumber = z
  .union([z.number(), z.string(), z.null(), z.undefined()])
  .transform((val) => {
    if (val === "" || val === null || val === undefined) return undefined;
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? n : NaN;
  })
  .refine((val) => val === undefined || Number.isFinite(val), {
    message: "Please enter a valid positive number.",
  });

export const onboardingSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required.").max(80),
  dob: z.string().optional().default(""),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say", ""]).optional().default(""),
  timezone: z.string().min(1).default("Asia/Kolkata"),
  weightUnit: z.enum(["kg", "lb"]).default("kg"),
  heightUnit: z.enum(["cm", "in"]).default("cm"),
  circumferenceUnit: z.enum(["cm", "in"]).default("in"),

  heightValue: z.coerce.number().positive("Height is required."),
  currentWeightValue: z.coerce.number().positive("Current weight is required."),
  targetWeightValue: z.coerce.number().positive("Target weight is required."),
  goalType: z.enum(["fat_loss", "muscle_gain", "recomposition", "maintenance"]),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  experience: z.enum(["beginner", "intermediate", "advanced"]),
  dailyStepsTarget: z.coerce.number().int().min(1000).max(50000).default(8000),
  workoutsPerWeek: z.coerce.number().int().min(1).max(7).default(4),

  waistValue: optionalPositiveNumber,
  chestValue: optionalPositiveNumber,
  hipsValue: optionalPositiveNumber,
  bicepsValue: optionalPositiveNumber,
  neckValue: optionalPositiveNumber,

  workoutLocation: z.enum(["home", "gym", "both"]),
  equipment: z.array(z.string()).default(["bodyweight"]),

  dietType: z.enum(["vegetarian", "eggetarian", "non_vegetarian", "mixed"]),
  allergies: z.array(z.string()).default([]),
  dietNotes: z.string().max(300).optional().default(""),

  workStart: z.string().optional().default("09:30"),
  workEnd: z.string().optional().default("18:30"),
  sleepTime: z.string().optional().default("23:30"),
  wakeTime: z.string().optional().default("07:00"),

  baselineLabel: z.string().trim().min(2).max(60).default("Initial Baseline"),
  baselineNotes: z.string().max(300).optional().default(""),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const weightLogSchema = z.object({
  value: z.coerce.number().positive("Enter a valid weight."),
  unit: z.enum(["kg", "lb"]).default("kg"),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date.").optional(),
  note: z.string().max(200).optional().default(""),
});

export const measurementLogSchema = z.object({
  measurementType: z.enum(["waist", "chest", "hips", "biceps", "forearms", "thighs", "neck"]),
  value: z.coerce.number().positive("Enter a valid measurement."),
  unit: z.enum(["cm", "in"]).default("in"),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date.").optional(),
  note: z.string().max(200).optional().default(""),
});

export const newBaselineSchema = z.object({
  label: z.string().trim().min(2, "Give this baseline snapshot a name.").max(60),
  startingWeightValue: z.coerce.number().positive(),
  targetWeightValue: z.coerce.number().positive(),
  weightUnit: z.enum(["kg", "lb"]).default("kg"),
  startingWaistValue: optionalPositiveNumber,
  circumferenceUnit: z.enum(["cm", "in"]).default("in"),
  dailyStepsTarget: z.coerce.number().int().min(1000).max(50000).default(8000),
  workoutsPerWeek: z.coerce.number().int().min(1).max(7).default(4),
  notes: z.string().max(300).optional().default(""),
});
