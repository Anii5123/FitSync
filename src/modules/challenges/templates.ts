export type ChallengeType = "steps_7d" | "workouts_30d" | "consistency_7d" | "custom_steps";
export type ChallengeUnit = "steps" | "workouts" | "days";

export interface ChallengeTemplate {
  type: ChallengeType;
  title: string;
  description: string;
  targetValue: number;
  unit: ChallengeUnit;
  durationDays: number;
}

/**
 * Healthy, sustainability-focused challenge templates.
 * Never rewards extreme weight loss speed or excessive training volume.
 */
export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    type: "steps_7d",
    title: "7-Day 50K Walking Challenge",
    description: "Walk 50,000 total steps this week (~7,150/day average).",
    targetValue: 50000,
    unit: "steps",
    durationDays: 7,
  },
  {
    type: "workouts_30d",
    title: "30-Day Consistency Training",
    description: "Complete 16 workouts over 30 days (~4/week with rest days).",
    targetValue: 16,
    unit: "workouts",
    durationDays: 30,
  },
  {
    type: "consistency_7d",
    title: "7-Day Habit Streak",
    description: "Hit at least 45% daily completion on 5 out of 7 days.",
    targetValue: 5,
    unit: "days",
    durationDays: 7,
  },
];

export interface BadgeStats {
  workoutsCompleted: number;
  maxStepsDay: number;
  streakDays: number;
  acceptedBuddies: number;
  challengesCompleted: number;
}

export interface EarnedBadge {
  id: string;
  emoji: string;
  title: string;
  description: string;
  earned: boolean;
}

export function computeBadges(stats: BadgeStats): EarnedBadge[] {
  return [
    {
      id: "first_workout",
      emoji: "🏋️",
      title: "First Rep",
      description: "Complete your first workout session",
      earned: stats.workoutsCompleted >= 1,
    },
    {
      id: "steps_10k",
      emoji: "👟",
      title: "10K Walker",
      description: "Hit 10,000 steps in a single day",
      earned: stats.maxStepsDay >= 10000,
    },
    {
      id: "streak_5",
      emoji: "🔥",
      title: "Steady Flame",
      description: "Maintain a 5-day consistency streak",
      earned: stats.streakDays >= 5,
    },
    {
      id: "first_buddy",
      emoji: "🤝",
      title: "Fitness Circle",
      description: "Connect with your first buddy",
      earned: stats.acceptedBuddies >= 1,
    },
    {
      id: "challenge_done",
      emoji: "🏆",
      title: "Finisher",
      description: "Complete a group or friend challenge",
      earned: stats.challengesCompleted >= 1,
    },
  ];
}

export function addDaysToLocalDate(localDate: string, daysToAdd: number): string {
  const [y, m, d] = localDate.split("-").map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + daysToAdd);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(
    dt.getUTCDate()
  ).padStart(2, "0")}`;
}

export function generateInviteCode(length = 8): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // excludes confusing 0/O/1/I
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}
