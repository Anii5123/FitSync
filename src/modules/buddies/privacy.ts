export type SharingDataType =
  | "steps"
  | "workout_streak"
  | "workouts_done"
  | "challenges"
  | "weight"
  | "waist"
  | "calories"
  | "photos";

export interface SharingOption {
  key: SharingDataType;
  label: string;
  description: string;
  sensitive: boolean;
  defaultEnabled: boolean;
}

/**
 * Granular per-buddy privacy defaults.
 * Non-sensitive accountability stats start ON; sensitive health/body
 * metrics ALWAYS start STRICTLY OFF until the user explicitly opts in.
 */
export const SHARING_OPTIONS: SharingOption[] = [
  {
    key: "steps",
    label: "Daily Steps",
    description: "Today's step count vs target",
    sensitive: false,
    defaultEnabled: true,
  },
  {
    key: "workouts_done",
    label: "Weekly Workouts",
    description: "Workouts completed in last 7 days",
    sensitive: false,
    defaultEnabled: true,
  },
  {
    key: "workout_streak",
    label: "Consistency",
    description: "Active days in the last 2 weeks",
    sensitive: false,
    defaultEnabled: true,
  },
  {
    key: "challenges",
    label: "Challenges",
    description: "Shared challenge progress (Phase 2.3)",
    sensitive: false,
    defaultEnabled: true,
  },
  {
    key: "weight",
    label: "Body Weight",
    description: "Latest weigh-in (private by default)",
    sensitive: true,
    defaultEnabled: false,
  },
  {
    key: "waist",
    label: "Waist Measurement",
    description: "Latest waist entry (private by default)",
    sensitive: true,
    defaultEnabled: false,
  },
  {
    key: "calories",
    label: "Calorie Intake",
    description: "Today's logged calories (private by default)",
    sensitive: true,
    defaultEnabled: false,
  },
  {
    key: "photos",
    label: "Progress Photos",
    description: "Private photo timeline (Phase 2.4 — off by default)",
    sensitive: true,
    defaultEnabled: false,
  },
];

export const REACTION_TYPES = [
  { value: "cheer", emoji: "🎉", label: "Cheer" },
  { value: "fire", emoji: "🔥", label: "Fire" },
  { value: "clap", emoji: "👏", label: "Respect" },
  { value: "strong", emoji: "💪", label: "Strong" },
] as const;

export type ReactionType = (typeof REACTION_TYPES)[number]["value"];

export function buildDefaultSharingRows(userId: string, buddyId: string) {
  return SHARING_OPTIONS.map((opt) => ({
    user_id: userId,
    buddy_id: buddyId,
    data_type: opt.key,
    is_enabled: opt.defaultEnabled,
  }));
}

export function isValidSharingDataType(value: string): value is SharingDataType {
  return SHARING_OPTIONS.some((o) => o.key === value);
}
