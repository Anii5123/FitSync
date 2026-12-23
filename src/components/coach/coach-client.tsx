"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock,
  Dumbbell,
  History,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import {
  evaluateTodayRecommendationsAction,
  logMissedMealAdaptationAction,
  respondToRecommendationAction,
  startAdaptedShortWorkoutAction,
  type CoachActionResult,
} from "@/app/(app)/coach/actions";
import { explainRecommendationAction } from "@/app/(app)/ai/actions";
import { cn } from "@/lib/utils";
import { DayModeSelector } from "@/components/dashboard/day-mode-selector";
import { getDayModeConfig, type DayMode } from "@/modules/habits/day-mode";
import { buildMissedMealGuidance, compressWorkoutPlan } from "@/modules/adaptive-engine/rules";
import type { AdaptivePlannedExercise, RuleCode } from "@/modules/adaptive-engine/types";

export interface RecommendationDTO {
  id: string;
  local_date: string;
  rule_code: RuleCode;
  trigger_summary: string;
  explanation: string;
  proposed_action_json: Record<string, unknown>;
  ai_explanation_json?: { friendly?: string; tip?: string } | null;
  status: "pending" | "accepted" | "dismissed";
  origin: string;
  created_at: string;
}

export interface CoachWorkoutDayDTO {
  id: string;
  name: string;
  estimated_minutes: number;
  exercises: AdaptivePlannedExercise[];
}

interface CoachClientProps {
  recommendations: RecommendationDTO[];
  workoutDays: CoachWorkoutDayDTO[];
  initialDayMode: DayMode;
}

const RULE_LABELS: Record<RuleCode, string> = {
  MISSED_MEAL: "Meal Adjuster",
  LOW_PROTEIN: "Protein Boost",
  SHORT_WORKOUT: "Workout Compressor",
  EQUIPMENT_SWAP: "Equipment Swap",
  POOR_SLEEP: "Recovery Check",
  LOW_STEPS: "Movement Nudge",
  WEIGHT_PLATEAU: "Trend Review",
};

export function CoachClient({
  recommendations,
  workoutDays,
  initialDayMode,
}: CoachClientProps) {
  const router = useRouter();
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [aiExplanations, setAiExplanations] = useState<
    Record<string, { friendly: string; tip: string }>
  >(() => {
    const seeded: Record<string, { friendly: string; tip: string }> = {};
    for (const r of recommendations) {
      if (r.ai_explanation_json?.friendly && r.ai_explanation_json?.tip) {
        seeded[r.id] = {
          friendly: r.ai_explanation_json.friendly,
          tip: r.ai_explanation_json.tip,
        };
      }
    }
    return seeded;
  });
  const [isPending, startTransition] = useTransition();

  // Interactive Missed Meal Simulator
  const [mealType, setMealType] = useState<"breakfast" | "lunch" | "snack" | "dinner">("breakfast");
  const [mealMode, setMealMode] = useState<"skipped" | "delayed">("skipped");

  // Interactive Workout Compressor
  const modeCfg = getDayModeConfig(initialDayMode);
  const [selectedDayId, setSelectedDayId] = useState<string>(workoutDays[0]?.id ?? "");
  const [availableMinutes, setAvailableMinutes] = useState<number>(
    modeCfg.suggestedWorkoutMinutes ?? 25
  );

  const pendingRecs = recommendations.filter((r) => r.status === "pending");
  const historyRecs = recommendations.filter((r) => r.status !== "pending");

  const mealPreview = useMemo(
    () => buildMissedMealGuidance(mealType, mealMode),
    [mealType, mealMode]
  );

  const selectedDay = workoutDays.find((d) => d.id === selectedDayId) ?? null;
  const workoutPreview = useMemo(() => {
    if (!selectedDay || selectedDay.exercises.length === 0) return null;
    return compressWorkoutPlan(
      selectedDay.exercises,
      selectedDay.estimated_minutes,
      availableMinutes
    );
  }, [selectedDay, availableMinutes]);

  function notify(res: CoachActionResult) {
    if (res.error) setToast({ type: "err", text: res.error });
    else if (res.success) setToast({ type: "ok", text: res.success });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Safety-First Rule Engine · Zero Starvation Rules
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Adaptive Coach
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Explainable adjustments for real-life disruptions. Every change requires your approval.
          </p>
        </div>

        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => notify(await evaluateTodayRecommendationsAction()))
          }
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", isPending && "animate-spin")} />
          Check Today&apos;s Plan
        </button>
      </div>

      {toast && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium",
            toast.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-red-500/30 bg-red-500/10 text-red-300"
          )}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 1-Tap Today's Mode */}
      <DayModeSelector initialMode={initialDayMode} />

      {/* Pending Recommendations */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          Active Recommendations ({pendingRecs.length})
        </h2>

        {pendingRecs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#1e3346] bg-[#0d1a26] p-6 text-center text-xs text-slate-400">
            No pending adjustments right now. Tap <strong>Check Today&apos;s Plan</strong> or use
            the quick adapters below when life gets busy.
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {pendingRecs.map((rec) => {
              const action = rec.proposed_action_json as {
                guidance?: { steps?: string[] };
                suggestions?: Array<{ name: string; portion: string; proteinG: number }>;
                incompatibleExercises?: string[];
              };
              return (
                <div
                  key={rec.id}
                  className="flex flex-col justify-between rounded-2xl border border-emerald-500/30 bg-[#0d1a26] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                        {RULE_LABELS[rec.rule_code]}
                      </span>
                      <span className="text-[11px] text-slate-500">{rec.local_date}</span>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-white">{rec.trigger_summary}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                      {rec.explanation}
                    </p>

                    {action.guidance?.steps && (
                      <ul className="mt-3 space-y-1 rounded-xl bg-[#07111a]/70 p-3 text-[11px] text-slate-300">
                        {action.guidance.steps.map((s) => (
                          <li key={s}>• {s}</li>
                        ))}
                      </ul>
                    )}

                    {action.suggestions && action.suggestions.length > 0 && (
                      <div className="mt-3 space-y-1 rounded-xl bg-[#07111a]/70 p-3 text-[11px]">
                        {action.suggestions.map((s) => (
                          <div key={s.name} className="flex justify-between text-slate-200">
                            <span>
                              {s.name} <span className="text-slate-500">({s.portion})</span>
                            </span>
                            <span className="font-bold text-cyan-300">+{s.proteinG}g P</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {action.incompatibleExercises && (
                      <p className="mt-2 text-[11px] text-amber-300">
                        Needs swap: {action.incompatibleExercises.join(", ")}{" "}
                        <Link href="/workouts" className="underline">
                          Open Workouts →
                        </Link>
                      </p>
                    )}

                    {aiExplanations[rec.id] && (
                      <div className="mt-3 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3 text-[11px] text-cyan-100">
                        <p className="font-bold text-cyan-300">✨ AI Coach Note</p>
                        <p className="mt-1">{aiExplanations[rec.id].friendly}</p>
                        <p className="mt-1 text-emerald-300">
                          Tip: {aiExplanations[rec.id].tip}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () =>
                          notify(await respondToRecommendationAction(rec.id, "accepted"))
                        )
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      <Check className="h-3.5 w-3.5" /> Accept
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () =>
                          notify(await respondToRecommendationAction(rec.id, "dismissed"))
                        )
                      }
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#1e3346] py-2 text-xs font-semibold text-slate-300 hover:border-slate-500"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await explainRecommendationAction(rec.id);
                          if (res.error) setToast({ type: "err", text: res.error });
                          else if (res.friendly && res.tip) {
                            setAiExplanations((prev) => ({
                              ...prev,
                              [rec.id]: { friendly: res.friendly!, tip: res.tip! },
                            }));
                          }
                        })
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <Sparkles className="h-3 w-3" /> Explain
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Interactive Real-Life Disruption Adapters */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Missed / Delayed Meal Adapter */}
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Utensils className="h-4 w-4 text-amber-400" /> Missed / Delayed Meal Helper
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Re-plan the rest of your day safely — never double your next meal.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as typeof mealType)}
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white"
            >
              <option value="breakfast">Breakfast</option>
              <option value="lunch">Lunch</option>
              <option value="snack">Snack</option>
              <option value="dinner">Dinner</option>
            </select>
            <select
              value={mealMode}
              onChange={(e) => setMealMode(e.target.value as typeof mealMode)}
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white"
            >
              <option value="skipped">Intentionally skipped</option>
              <option value="delayed">Simply delayed</option>
            </select>
          </div>

          <div className="mt-3 rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-3.5 text-xs">
            <p className="font-bold text-emerald-300">{mealPreview.title}</p>
            <ul className="mt-2 space-y-1 text-slate-300">
              {mealPreview.steps.map((s) => (
                <li key={s}>• {s}</li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            disabled={isPending}
            onClick={() =>
              startTransition(async () =>
                notify(await logMissedMealAdaptationAction(mealType, mealMode))
              )
            }
            className="mt-4 w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            Save &amp; Apply Meal Adjustment
          </button>
        </section>

        {/* Short-on-Time Workout Compressor */}
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Dumbbell className="h-4 w-4 text-cyan-400" /> Short-on-Time Workout Compressor
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Have 25 minutes instead of 60? Prioritize compounds and preserve recovery.
          </p>

          {workoutDays.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-[#1e3346] p-4 text-xs text-slate-400">
              Activate a starter workout plan in{" "}
              <Link href="/workouts" className="text-emerald-400 underline">
                Workouts
              </Link>{" "}
              to compress any day.
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <select
                  value={selectedDayId}
                  onChange={(e) => setSelectedDayId(e.target.value)}
                  className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white"
                >
                  {workoutDays.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.estimated_minutes}m)
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-2 rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs">
                  <Clock className="h-3.5 w-3.5 text-cyan-400" />
                  <input
                    type="number"
                    min={15}
                    max={60}
                    step={5}
                    value={availableMinutes}
                    onChange={(e) => setAvailableMinutes(Number(e.target.value))}
                    className="w-12 bg-transparent font-bold text-white outline-none"
                  />
                  <span className="text-slate-400">min</span>
                </div>
              </div>

              {workoutPreview && (
                <div className="mt-3 rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-3.5 text-xs">
                  <p className="text-slate-300">{workoutPreview.summary}</p>
                  <div className="mt-2 space-y-1">
                    {workoutPreview.keptExercises.map((k) => (
                      <div key={k.exerciseId} className="flex justify-between text-slate-200">
                        <span>
                          {k.name}{" "}
                          {k.isCompound && (
                            <span className="text-[10px] font-bold text-emerald-400">
                              COMPOUND
                            </span>
                          )}
                        </span>
                        <span className="text-slate-400">
                          {k.adaptedSets} × {k.targetReps} ({k.restSeconds}s rest)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isPending || !selectedDay}
                onClick={() =>
                  startTransition(async () => {
                    if (!selectedDay) return;
                    const res = await startAdaptedShortWorkoutAction(
                      selectedDay.id,
                      availableMinutes
                    );
                    notify(res);
                    if (res.sessionId) router.push("/workouts");
                  })
                }
                className="mt-4 w-full rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Start Adapted {availableMinutes}-Min Session
              </button>
            </>
          )}
        </section>
      </div>

      {/* History Audit Trail */}
      <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <h2 className="flex items-center gap-2 text-sm font-bold text-white">
          <History className="h-4 w-4 text-slate-400" /> Recommendation History
        </h2>
        <div className="mt-3 space-y-2">
          {historyRecs.length === 0 ? (
            <p className="text-xs text-slate-500">Accepted or dismissed suggestions appear here.</p>
          ) : (
            historyRecs.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{r.trigger_summary}</span>
                  <span className="ml-2 text-[11px] text-slate-500">
                    {RULE_LABELS[r.rule_code]} · {r.local_date}
                  </span>
                </div>
                <span
                  className={cn(
                    "rounded px-2 py-0.5 text-[10px] font-bold uppercase",
                    r.status === "accepted"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-slate-700/40 text-slate-400"
                  )}
                >
                  {r.status}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
