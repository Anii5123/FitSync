export type RuleCode =
  | "MISSED_MEAL"
  | "LOW_PROTEIN"
  | "SHORT_WORKOUT"
  | "EQUIPMENT_SWAP"
  | "POOR_SLEEP"
  | "LOW_STEPS"
  | "WEIGHT_PLATEAU";

export interface AdaptiveRecommendation {
  ruleCode: RuleCode;
  triggerSummary: string;
  explanation: string;
  proposedAction: Record<string, unknown>;
  requiresApproval: true;
}

export interface AdaptiveMealState {
  mealType: "breakfast" | "lunch" | "snack" | "dinner";
  status: "planned" | "completed" | "skipped" | "delayed" | "adjusted";
}

export interface AdaptiveWeightEntry {
  localDate: string;
  weightKg: number;
}

export interface AdaptivePlannedExercise {
  exerciseId: string;
  name: string;
  isCompound: boolean;
  targetSets: number;
  targetReps: string;
  restSeconds: number;
  equipment: string[];
}

export interface AdaptiveContext {
  localDate: string;
  localHour: number;
  dietType: "vegetarian" | "eggetarian" | "non_vegetarian" | "mixed";
  allergies: string[];
  availableEquipment: string[];
  meals: AdaptiveMealState[];
  proteinConsumedG: number;
  proteinTargetG: number;
  stepsToday: number | null;
  stepsTarget: number;
  lastSleepMinutes: number | null;
  weightLogs: AdaptiveWeightEntry[];
  plannedWorkoutExercises?: AdaptivePlannedExercise[];
  plannedWorkoutMinutes?: number;
  availableWorkoutMinutes?: number | null;
}

export interface CompressedWorkoutResult {
  originalMinutes: number;
  targetMinutes: number;
  keptExercises: Array<{
    exerciseId: string;
    name: string;
    isCompound: boolean;
    originalSets: number;
    adaptedSets: number;
    targetReps: string;
    restSeconds: number;
  }>;
  droppedExercises: string[];
  summary: string;
}
