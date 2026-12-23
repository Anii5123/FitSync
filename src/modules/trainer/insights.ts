export type ClientRiskLevel = "on_track" | "needs_nudge" | "at_risk";

export function classifyClientRisk(params: {
  avgCompletion7d: number;
  missedWorkouts: boolean;
  plateauFlag: boolean;
}): ClientRiskLevel {
  if (params.avgCompletion7d < 35) return "at_risk";
  if (params.avgCompletion7d < 60 || params.missedWorkouts || params.plateauFlag) {
    return "needs_nudge";
  }
  return "on_track";
}

export const RISK_BADGE_META: Record<ClientRiskLevel, { label: string; className: string }> = {
  on_track: {
    label: "On Track",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  needs_nudge: {
    label: "Needs Nudge",
    className: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  },
  at_risk: {
    label: "At Risk",
    className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
};

export const WORKOUT_TEMPLATE_PRESETS = [
  {
    key: "home_full_body_3",
    title: "3-Day Home Bodyweight Starter",
    summary: "Great for busy beginners or travel weeks.",
  },
  {
    key: "home_dumbbells_4",
    title: "4-Day Home 5 kg Dumbbell Split",
    summary: "Upper/lower progression using minimal gear.",
  },
  {
    key: "gym_upper_lower_4",
    title: "4-Day Gym Upper / Lower Split",
    summary: "Balanced compound hypertrophy & strength.",
  },
] as const;
