import { matchesEquipment } from "@/modules/workouts/helpers";
import type {
  AdaptiveContext,
  AdaptivePlannedExercise,
  AdaptiveRecommendation,
  CompressedWorkoutResult,
} from "@/modules/adaptive-engine/types";

interface ProteinSuggestion {
  name: string;
  portion: string;
  proteinG: number;
  diet: "vegetarian" | "eggetarian" | "non_vegetarian";
  tags: string[];
}

const PROTEIN_SUGGESTIONS: ProteinSuggestion[] = [
  { name: "Boiled Soya Chunks Chaat", portion: "1 katori (40g dry)", proteinG: 20, diet: "vegetarian", tags: ["soy"] },
  { name: "Paneer Bhurji", portion: "100g low-fat paneer", proteinG: 20, diet: "vegetarian", tags: ["dairy"] },
  { name: "Hung Curd / Greek Yogurt Bowl", portion: "1 bowl (150g)", proteinG: 14, diet: "vegetarian", tags: ["dairy"] },
  { name: "Roasted Chana + Peanuts", portion: "1 katori (40g)", proteinG: 9, diet: "vegetarian", tags: ["peanuts"] },
  { name: "Whey / Plant Protein Shake", portion: "1 scoop in water", proteinG: 24, diet: "vegetarian", tags: ["dairy"] },
  { name: "Moong Dal Sprouts Salad", portion: "1.5 katori", proteinG: 11, diet: "vegetarian", tags: [] },
  { name: "Boiled Eggs", portion: "2 whole eggs + 1 white", proteinG: 16, diet: "eggetarian", tags: ["eggs"] },
  { name: "Egg Bhurji", portion: "2 eggs + veggies", proteinG: 13, diet: "eggetarian", tags: ["eggs"] },
  { name: "Grilled Chicken Breast / Tikka", portion: "120g cooked", proteinG: 30, diet: "non_vegetarian", tags: [] },
  { name: "Grilled Surmai / Fish", portion: "120g cooked", proteinG: 27, diet: "non_vegetarian", tags: [] },
];

export function suggestProteinFoods(
  dietType: AdaptiveContext["dietType"],
  allergies: string[]
): ProteinSuggestion[] {
  const allergyText = allergies.join(" ").toLowerCase();

  const filtered = PROTEIN_SUGGESTIONS.filter((s) => {
    if (dietType === "vegetarian" && s.diet !== "vegetarian") return false;
    if (dietType === "eggetarian" && s.diet === "non_vegetarian") return false;

    if (allergyText.includes("dairy") && s.tags.includes("dairy")) return false;
    if (allergyText.includes("lactose") && s.tags.includes("dairy")) return false;
    if (allergyText.includes("soy") && s.tags.includes("soy")) return false;
    if (allergyText.includes("egg") && s.tags.includes("eggs")) return false;
    if (allergyText.includes("peanut") && s.tags.includes("peanuts")) return false;

    return true;
  });

  // For 'mixed' users (veg some days, non-veg some days), give a balanced mix!
  if (dietType === "mixed") {
    const veg = filtered.find((s) => s.diet === "vegetarian");
    const egg = filtered.find((s) => s.diet === "eggetarian");
    const nonVeg = filtered.find((s) => s.diet === "non_vegetarian");
    const balanced = [veg, egg, nonVeg].filter((x): x is ProteinSuggestion => Boolean(x));
    if (balanced.length > 0) return balanced;
  }

  return filtered.slice(0, 3);
}

/**
 * Pure helper: compresses a workout safely to fit limited available time.
 * Prioritizes compound lifts, trims accessory volume, tightens rest intervals.
 * Never stacks extra volume onto future days.
 */
export function compressWorkoutPlan(
  exercises: AdaptivePlannedExercise[],
  originalMinutes: number,
  targetMinutes: number
): CompressedWorkoutResult {
  const safeTarget = Math.max(15, Math.min(targetMinutes, originalMinutes));
  const compounds = exercises.filter((e) => e.isCompound);
  const accessories = exercises.filter((e) => !e.isCompound);

  const maxExercises = safeTarget <= 20 ? 3 : safeTarget <= 30 ? 4 : 5;
  const prioritized = [...compounds, ...accessories];
  const kept = prioritized.slice(0, maxExercises);
  const dropped = prioritized.slice(maxExercises).map((e) => e.name);

  const keptExercises = kept.map((ex) => ({
    exerciseId: ex.exerciseId,
    name: ex.name,
    isCompound: ex.isCompound,
    originalSets: ex.targetSets,
    adaptedSets: ex.isCompound ? Math.max(2, Math.min(ex.targetSets, safeTarget <= 25 ? 2 : 3)) : Math.max(1, ex.targetSets - 1),
    targetReps: ex.targetReps,
    restSeconds: Math.min(ex.restSeconds, safeTarget <= 25 ? 60 : 75),
  }));

  return {
    originalMinutes,
    targetMinutes: safeTarget,
    keptExercises,
    droppedExercises: dropped,
    summary: `Kept ${keptExercises.length} priority movement(s) (${compounds.length > 0 ? "compounds first" : "balanced"}) and trimmed ${dropped.length} accessory exercise(s) so you finish in ~${safeTarget} min without hurting recovery.`,
  };
}

/**
 * Builds a safe, non-punitive adjustment for a missed or delayed meal.
 * Never doubles the next meal or encourages compensatory starvation.
 */
export function buildMissedMealGuidance(
  mealType: "breakfast" | "lunch" | "snack" | "dinner",
  status: "skipped" | "delayed"
) {
  if (status === "delayed") {
    return {
      title: `Delayed ${mealType}`,
      steps: [
        `Have your ${mealType} when free, keeping normal portion sizes.`,
        "Space your next meal at least 2.5–3 hours later if needed.",
        "Drink water first — no need to skip dinner or punish yourself.",
      ],
      policy: "no_starvation_no_doubling",
    };
  }

  if (mealType === "breakfast") {
    return {
      title: "Missed breakfast",
      steps: [
        "1:00 PM: Eat your normal, balanced lunch (do NOT double portions).",
        "5:00 PM: Add one protein-focused snack (e.g., sprouts, curd, eggs, or chana).",
        "8:30 PM: Keep your normal dinner to protect sleep & recovery.",
      ],
      policy: "no_starvation_no_doubling",
    };
  }

  return {
    title: `Skipped ${mealType}`,
    steps: [
      "Resume your normal next scheduled meal — do NOT double the portion.",
      "Prioritize protein and fiber in the remaining meal(s) today.",
      "One missed meal will not affect weekly progress.",
    ],
    policy: "no_starvation_no_doubling",
  };
}

/**
 * Deterministic FitSync Adaptive Rule Engine.
 * Zero network calls, zero LLM risk, 100% explainable and unit-testable.
 */
export function evaluateAdaptiveRules(ctx: AdaptiveContext): AdaptiveRecommendation[] {
  const recs: AdaptiveRecommendation[] = [];

  // 1. MISSED_MEAL
  const missed = ctx.meals.find((m) => m.status === "skipped" || m.status === "delayed");
  if (missed) {
    const mode = missed.status === "delayed" ? "delayed" : "skipped";
    const guidance = buildMissedMealGuidance(missed.mealType, mode);
    recs.push({
      ruleCode: "MISSED_MEAL",
      triggerSummary: `${missed.mealType} was marked ${mode}`,
      explanation: `No stress — one ${mode} meal won't derail your week. Keep remaining meals normal and add a targeted protein snack instead of doubling your next meal.`,
      proposedAction: {
        mealType: missed.mealType,
        mode,
        guidance,
      },
      requiresApproval: true,
    });
  }

  // 2. LOW_PROTEIN (evening check >= 17:00 local)
  if (
    ctx.localHour >= 17 &&
    ctx.proteinTargetG > 0 &&
    ctx.proteinConsumedG < ctx.proteinTargetG * 0.7
  ) {
    const remaining = Math.round(ctx.proteinTargetG - ctx.proteinConsumedG);
    const options = suggestProteinFoods(ctx.dietType, ctx.allergies);
    recs.push({
      ruleCode: "LOW_PROTEIN",
      triggerSummary: `${Math.round(ctx.proteinConsumedG)}g / ${Math.round(ctx.proteinTargetG)}g protein logged`,
      explanation: `You're ~${remaining}g short of today's protein target. Adding one simple protein option tonight helps preserve muscle and fullness without cutting calories.`,
      proposedAction: {
        remainingProteinG: remaining,
        suggestions: options,
      },
      requiresApproval: true,
    });
  }

  // 3. SHORT_WORKOUT (when user has less time than planned)
  if (
    ctx.plannedWorkoutExercises &&
    ctx.plannedWorkoutExercises.length > 0 &&
    ctx.plannedWorkoutMinutes &&
    ctx.availableWorkoutMinutes &&
    ctx.availableWorkoutMinutes < ctx.plannedWorkoutMinutes
  ) {
    const compressed = compressWorkoutPlan(
      ctx.plannedWorkoutExercises,
      ctx.plannedWorkoutMinutes,
      ctx.availableWorkoutMinutes
    );
    recs.push({
      ruleCode: "SHORT_WORKOUT",
      triggerSummary: `Only ${ctx.availableWorkoutMinutes} min available vs ${ctx.plannedWorkoutMinutes} min planned`,
      explanation: compressed.summary,
      proposedAction: { compressed },
      requiresApproval: true,
    });
  }

  // 4. EQUIPMENT_SWAP (Gym -> Home continuity)
  if (ctx.plannedWorkoutExercises && ctx.plannedWorkoutExercises.length > 0) {
    const incompatible = ctx.plannedWorkoutExercises.filter(
      (e) => !matchesEquipment(e.equipment, ctx.availableEquipment)
    );
    if (incompatible.length > 0) {
      recs.push({
        ruleCode: "EQUIPMENT_SWAP",
        triggerSummary: `${incompatible.length} planned exercise(s) need unavailable gear`,
        explanation:
          "Your saved equipment doesn't match some lifts in today's plan. Use the Gym ↔ Home Swap button in Workouts to keep the exact same movement patterns with zero lost progress.",
        proposedAction: {
          incompatibleExercises: incompatible.map((e) => e.name),
          href: "/workouts",
        },
        requiresApproval: true,
      });
    }
  }

  // 5. POOR_SLEEP (< 5.5 hours = 330 min)
  if (ctx.lastSleepMinutes !== null && ctx.lastSleepMinutes > 0 && ctx.lastSleepMinutes < 330) {
    const hrs = (ctx.lastSleepMinutes / 60).toFixed(1);
    recs.push({
      ruleCode: "POOR_SLEEP",
      triggerSummary: `Last night's sleep was ${hrs} hrs`,
      explanation:
        "Training hard on low sleep raises fatigue and injury risk. Consider keeping RPE around 6–7, trimming 1 working set per lift, or taking a brisk mobility walk instead.",
      proposedAction: {
        sleepHours: Number(hrs),
        suggestion: "Reduce working sets by 1 or lower intensity to RPE 6–7 today.",
      },
      requiresApproval: true,
    });
  }

  // 6. LOW_STEPS (evening check >= 17:00 local, < 50% of target)
  if (
    ctx.localHour >= 17 &&
    ctx.stepsToday !== null &&
    ctx.stepsTarget > 0 &&
    ctx.stepsToday < ctx.stepsTarget * 0.5
  ) {
    const remaining = ctx.stepsTarget - ctx.stepsToday;
    recs.push({
      ruleCode: "LOW_STEPS",
      triggerSummary: `${ctx.stepsToday.toLocaleString()} / ${ctx.stepsTarget.toLocaleString()} steps so far`,
      explanation: `No need to chase all ${remaining.toLocaleString()} remaining steps tonight. A relaxed 15–20 minute post-dinner walk adds ~1,800 steps and aids digestion with zero step-debt carryover tomorrow.`,
      proposedAction: {
        suggestedWalkMinutes: 20,
        policy: "no_step_debt",
      },
      requiresApproval: true,
    });
  }

  // 7. WEIGHT_PLATEAU (14+ days span with < 0.25 kg net change)
  if (ctx.weightLogs.length >= 4) {
    const sorted = [...ctx.weightLogs].sort((a, b) => a.localDate.localeCompare(b.localDate));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const daysSpan =
      (Date.parse(last.localDate) - Date.parse(first.localDate)) / (1000 * 60 * 60 * 24);
    const delta = Math.abs(last.weightKg - first.weightKg);

    if (daysSpan >= 14 && delta < 0.25) {
      recs.push({
        ruleCode: "WEIGHT_PLATEAU",
        triggerSummary: `Weight steady (~${last.weightKg} kg) over ${Math.round(daysSpan)} days`,
        explanation:
          "Short plateaus are completely normal (water retention, stress, sleep, sodium). Review your weekly adherence, average steps, protein, and sleep before making any target adjustments — FitSync never auto-cuts calories.",
        proposedAction: {
          daysSpan: Math.round(daysSpan),
          reviewItems: ["Meal logging consistency", "Average daily steps", "Sleep average", "Waist measurement trend"],
          autoCutCalories: false,
        },
        requiresApproval: true,
      });
    }
  }

  return recs;
}
