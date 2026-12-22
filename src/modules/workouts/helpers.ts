export interface ExerciseCandidate {
  id: string;
  name: string;
  movement_pattern: string;
  equipment: string[];
}

/**
 * Checks whether an exercise can be performed with a user's available equipment.
 * Bodyweight exercises require zero gear and are always compatible.
 */
export function matchesEquipment(
  exerciseEquipment: string[],
  availableEquipment: string[]
): boolean {
  if (exerciseEquipment.length === 0) return true;
  if (exerciseEquipment.includes("bodyweight")) return true;
  return exerciseEquipment.some((eq) => availableEquipment.includes(eq));
}

/**
 * Epley estimated 1-rep max helper for movement-pattern strength tracking.
 */
export function estimate1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export function calculateSessionVolume(
  sets: Array<{ reps: number; weight_kg: number }>
): number {
  return Math.round(
    sets.reduce((acc, s) => acc + Math.max(0, Number(s.reps)) * Math.max(0, Number(s.weight_kg)), 0)
  );
}

/**
 * Filters exercise alternatives prioritizing user equipment first.
 */
export function rankCompatibleAlternatives<T extends ExerciseCandidate>(
  candidates: T[],
  availableEquipment: string[]
): Array<T & { compatible: boolean }> {
  return candidates
    .map((c) => ({
      ...c,
      compatible: matchesEquipment(c.equipment, availableEquipment),
    }))
    .sort((a, b) => Number(b.compatible) - Number(a.compatible));
}

export interface StarterDayTemplate {
  dayNumber: number;
  name: string;
  estimatedMinutes: number;
  exercises: Array<{ slug: string; sets: number; reps: string; rest: number }>;
}

export const STARTER_PLANS: Record<
  "home_full_body_3" | "home_dumbbells_4" | "gym_upper_lower_4",
  { name: string; description: string; days: StarterDayTemplate[] }
> = {
  home_full_body_3: {
    name: "Home Bodyweight 3-Day",
    description: "No equipment required — balanced push, pull, legs & core.",
    days: [
      {
        dayNumber: 1,
        name: "Full Body A",
        estimatedMinutes: 40,
        exercises: [
          { slug: "push-ups", sets: 3, reps: "8-15", rest: 75 },
          { slug: "bodyweight-squat", sets: 3, reps: "12-20", rest: 75 },
          { slug: "backpack-row", sets: 3, reps: "10-15", rest: 75 },
          { slug: "glute-bridge", sets: 3, reps: "12-15", rest: 60 },
          { slug: "plank", sets: 3, reps: "30-45s", rest: 60 },
        ],
      },
      {
        dayNumber: 2,
        name: "Full Body B",
        estimatedMinutes: 40,
        exercises: [
          { slug: "pike-push-ups", sets: 3, reps: "6-12", rest: 75 },
          { slug: "reverse-lunge", sets: 3, reps: "10/leg", rest: 75 },
          { slug: "towel-isometric-row", sets: 3, reps: "10-12", rest: 60 },
          { slug: "single-leg-rdl-bw", sets: 3, reps: "10/leg", rest: 60 },
          { slug: "dead-bug", sets: 3, reps: "10/side", rest: 45 },
        ],
      },
      {
        dayNumber: 3,
        name: "Full Body C",
        estimatedMinutes: 40,
        exercises: [
          { slug: "incline-push-ups", sets: 3, reps: "10-15", rest: 60 },
          { slug: "bulgarian-split-squat-bw", sets: 3, reps: "8-12/leg", rest: 75 },
          { slug: "superman-hold", sets: 3, reps: "12-15", rest: 60 },
          { slug: "calf-raise-bw", sets: 3, reps: "15-20", rest: 45 },
          { slug: "mountain-climbers", sets: 3, reps: "30s", rest: 45 },
        ],
      },
    ],
  },
  home_dumbbells_4: {
    name: "Home 5 kg Dumbbells 4-Day",
    description: "Upper/Lower split tailored for light-to-moderate home dumbbells.",
    days: [
      {
        dayNumber: 1,
        name: "Upper A (Push Focus)",
        estimatedMinutes: 45,
        exercises: [
          { slug: "db-floor-press", sets: 3, reps: "12-15", rest: 75 },
          { slug: "db-row", sets: 3, reps: "12-15", rest: 75 },
          { slug: "db-shoulder-press", sets: 3, reps: "10-14", rest: 75 },
          { slug: "db-lateral-raise", sets: 3, reps: "12-18", rest: 60 },
          { slug: "db-bicep-curl", sets: 3, reps: "12-15", rest: 60 },
        ],
      },
      {
        dayNumber: 2,
        name: "Lower A (Squat Focus)",
        estimatedMinutes: 45,
        exercises: [
          { slug: "db-goblet-squat", sets: 4, reps: "12-15", rest: 90 },
          { slug: "db-rdl", sets: 3, reps: "12-15", rest: 75 },
          { slug: "db-reverse-lunge", sets: 3, reps: "10/leg", rest: 75 },
          { slug: "db-calf-raise", sets: 3, reps: "15-20", rest: 45 },
          { slug: "plank", sets: 3, reps: "40s", rest: 45 },
        ],
      },
      {
        dayNumber: 3,
        name: "Upper B (Pull Focus)",
        estimatedMinutes: 45,
        exercises: [
          { slug: "push-ups", sets: 3, reps: "10-15", rest: 75 },
          { slug: "db-single-arm-row", sets: 4, reps: "12/side", rest: 60 },
          { slug: "db-rear-delt-fly", sets: 3, reps: "12-16", rest: 60 },
          { slug: "db-overhead-tricep-ext", sets: 3, reps: "12-15", rest: 60 },
          { slug: "db-hammer-curl", sets: 3, reps: "12-15", rest: 60 },
        ],
      },
      {
        dayNumber: 4,
        name: "Lower B (Hinge & Core)",
        estimatedMinutes: 45,
        exercises: [
          { slug: "db-split-squat", sets: 3, reps: "10/leg", rest: 75 },
          { slug: "db-glute-bridge", sets: 3, reps: "12-15", rest: 60 },
          { slug: "db-step-up", sets: 3, reps: "10/leg", rest: 60 },
          { slug: "db-farmers-carry", sets: 3, reps: "40s", rest: 60 },
          { slug: "russian-twist", sets: 3, reps: "16", rest: 45 },
        ],
      },
    ],
  },
  gym_upper_lower_4: {
    name: "Gym Upper/Lower 4-Day",
    description: "Classic strength progression with compound lifts & gym machines.",
    days: [
      {
        dayNumber: 1,
        name: "Upper A",
        estimatedMinutes: 60,
        exercises: [
          { slug: "barbell-bench-press", sets: 4, reps: "6-10", rest: 120 },
          { slug: "cable-seated-row", sets: 4, reps: "8-12", rest: 90 },
          { slug: "db-shoulder-press", sets: 3, reps: "8-12", rest: 90 },
          { slug: "lat-pulldown", sets: 3, reps: "10-12", rest: 75 },
          { slug: "cable-tricep-pushdown", sets: 3, reps: "12-15", rest: 60 },
        ],
      },
      {
        dayNumber: 2,
        name: "Lower A",
        estimatedMinutes: 60,
        exercises: [
          { slug: "barbell-back-squat", sets: 4, reps: "6-10", rest: 120 },
          { slug: "db-rdl", sets: 3, reps: "8-12", rest: 90 },
          { slug: "leg-press", sets: 3, reps: "10-12", rest: 90 },
          { slug: "leg-curl-machine", sets: 3, reps: "10-15", rest: 60 },
          { slug: "hanging-knee-raise", sets: 3, reps: "10-15", rest: 60 },
        ],
      },
      {
        dayNumber: 3,
        name: "Upper B",
        estimatedMinutes: 55,
        exercises: [
          { slug: "db-incline-bench-press", sets: 3, reps: "8-12", rest: 90 },
          { slug: "barbell-row", sets: 4, reps: "8-10", rest: 90 },
          { slug: "barbell-overhead-press", sets: 3, reps: "6-10", rest: 90 },
          { slug: "cable-face-pull", sets: 3, reps: "12-15", rest: 60 },
          { slug: "db-bicep-curl", sets: 3, reps: "10-12", rest: 60 },
        ],
      },
      {
        dayNumber: 4,
        name: "Lower B",
        estimatedMinutes: 55,
        exercises: [
          { slug: "barbell-deadlift", sets: 3, reps: "5-8", rest: 150 },
          { slug: "db-goblet-squat", sets: 3, reps: "10-12", rest: 90 },
          { slug: "leg-extension-machine", sets: 3, reps: "12-15", rest: 60 },
          { slug: "calf-raise-machine", sets: 3, reps: "12-15", rest: 45 },
          { slug: "plank", sets: 3, reps: "45-60s", rest: 45 },
        ],
      },
    ],
  },
};
