"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Dumbbell,
  Play,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  addWorkoutExerciseAction,
  completeWorkoutSessionAction,
  createStarterPlanAction,
  deleteExerciseSetAction,
  deleteWorkoutExerciseAction,
  logExerciseSetAction,
  startWorkoutSessionAction,
  type WorkoutActionResult,
} from "@/app/(app)/workouts/actions";
import { cn } from "@/lib/utils";
import { formatWeight, type WeightUnit } from "@/lib/units";
import {
  GYM_EQUIPMENT,
  HOME_EQUIPMENT,
  MOVEMENT_PATTERNS,
  MUSCLE_GROUPS,
} from "@/modules/workouts/schemas";
import {
  calculateSessionVolume,
  matchesEquipment,
  rankCompatibleAlternatives,
} from "@/modules/workouts/helpers";

export interface ExerciseDTO {
  id: string;
  name: string;
  muscle_group: string;
  movement_pattern: string;
  difficulty: string;
  is_compound: boolean;
  instructions: string;
  equipment: string[];
  alternativeIds: string[];
}

export interface PlanExerciseDTO {
  id: string;
  exercise_id: string;
  sequence: number;
  target_sets: number;
  target_reps: string;
  rest_seconds: number;
}

export interface WorkoutDayDTO {
  id: string;
  day_number: number;
  name: string;
  estimated_minutes: number;
  exercises: PlanExerciseDTO[];
}

export interface WorkoutPlanDTO {
  id: string;
  name: string;
  description: string;
  days: WorkoutDayDTO[];
}

export interface ExerciseSetDTO {
  id: string;
  exercise_id: string | null;
  exercise_name_snapshot: string;
  movement_pattern_snapshot: string;
  set_number: number;
  reps: number;
  weight_kg: number;
  rpe: number | null;
}

export interface WorkoutSessionDTO {
  id: string;
  workout_day_id: string | null;
  title: string;
  local_date: string;
  started_at: string;
  completed_at: string | null;
  planned_minutes: number;
  actual_minutes: number | null;
  was_adapted: boolean;
  adaptation_reason: string;
  sets: ExerciseSetDTO[];
}

interface WorkoutsClientProps {
  weightUnit: WeightUnit;
  userEquipment: string[];
  exercises: ExerciseDTO[];
  activePlan: WorkoutPlanDTO | null;
  activeSession: WorkoutSessionDTO | null;
  history: WorkoutSessionDTO[];
}

export function WorkoutsClient({
  weightUnit,
  userEquipment,
  exercises,
  activePlan,
  activeSession,
  history,
}: WorkoutsClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"runner" | "plans" | "library" | "history">(
    activeSession ? "runner" : activePlan ? "runner" : "plans"
  );
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Library / filter state
  const [search, setSearch] = useState("");
  const [patternFilter, setPatternFilter] = useState("all");
  const [muscleFilter, setMuscleFilter] = useState("all");
  const [eqMode, setEqMode] = useState<"all" | "mine" | "home" | "gym">("all");

  // Swap modal
  const [swapTarget, setSwapTarget] = useState<{ ex: ExerciseDTO; mode: "runner" | "library" } | null>(null);
  const [swappedMap, setSwappedMap] = useState<Record<string, ExerciseDTO>>({});

  // Add exercise to plan modal
  const [addToDayId, setAddToDayId] = useState<string | null>(null);

  // Quick freestyle / rest timer
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Set input map per exercise id
  const [setInputs, setSetInputs] = useState<
    Record<string, { reps: string; weight: string; rpe: string }>
  >({});

  useEffect(() => {
    if (!timerRunning || restSecondsLeft <= 0) return;
    const t = setInterval(() => {
      setRestSecondsLeft((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [timerRunning, restSecondsLeft]);

  const exById = useMemo(() => {
    const m = new Map<string, ExerciseDTO>();
    exercises.forEach((e) => m.set(e.id, e));
    return m;
  }, [exercises]);

  function notify(res: WorkoutActionResult) {
    if (res.error) setToast({ type: "err", text: res.error });
    else if (res.success) setToast({ type: "ok", text: res.success });
    router.refresh();
  }

  function startRest(seconds: number) {
    setRestSecondsLeft(seconds);
    setTimerRunning(true);
  }

  const activeDay = useMemo(() => {
    if (!activeSession || !activePlan) return null;
    return activePlan.days.find((d) => d.id === activeSession.workout_day_id) ?? null;
  }, [activeSession, activePlan]);

  const filteredExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((e) => {
      if (patternFilter !== "all" && e.movement_pattern !== patternFilter) return false;
      if (muscleFilter !== "all" && e.muscle_group !== muscleFilter) return false;
      if (eqMode === "mine" && !matchesEquipment(e.equipment, userEquipment)) return false;
      if (eqMode === "home" && !matchesEquipment(e.equipment, HOME_EQUIPMENT)) return false;
      if (eqMode === "gym" && !matchesEquipment(e.equipment, GYM_EQUIPMENT)) return false;
      if (q && !e.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exercises, search, patternFilter, muscleFilter, eqMode, userEquipment]);

  const swapAlternatives = useMemo(() => {
    if (!swapTarget) return [];
    const direct = swapTarget.ex.alternativeIds
      .map((id) => exById.get(id))
      .filter((x): x is ExerciseDTO => Boolean(x));
    const pool =
      direct.length > 0
        ? direct
        : exercises.filter(
            (e) =>
              e.movement_pattern === swapTarget.ex.movement_pattern && e.id !== swapTarget.ex.id
          );
    return rankCompatibleAlternatives(pool, userEquipment);
  }, [swapTarget, exById, exercises, userEquipment]);

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Workouts &amp; Gym ↔ Home
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {exercises.length} exercises · {userEquipment.length} equipment item(s) saved in profile
          </p>
        </div>

        {/* Floating Rest Timer Pill */}
        {(restSecondsLeft > 0 || timerRunning) && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-300">
            <Clock className="h-4 w-4" />
            <span>Rest: {restSecondsLeft}s</span>
            <button
              type="button"
              onClick={() => setRestSecondsLeft((s) => s + 15)}
              className="rounded bg-[#0d1a26] px-1.5 py-0.5 text-[10px] text-white"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setRestSecondsLeft(0);
              }}
              className="rounded bg-[#0d1a26] px-1.5 py-0.5 text-[10px] text-slate-300"
            >
              Skip
            </button>
          </div>
        )}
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["runner", activeSession ? "Active Session ●" : "Start Workout"],
            ["plans", "Plans"],
            ["library", `Exercises (${exercises.length})`],
            ["history", `History (${history.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
              tab === key
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-[#1e3346] bg-[#0d1a26] text-slate-400 hover:text-white"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: ACTIVE WORKOUT RUNNER */}
      {tab === "runner" && (
        <div className="space-y-4">
          {!activeSession ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {activePlan ? (
                activePlan.days.map((day) => (
                  <div
                    key={day.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-[#132433] px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                          Day {day.day_number}
                        </span>
                        <span className="text-xs text-slate-400">~{day.estimated_minutes} min</span>
                      </div>
                      <h3 className="mt-2 text-lg font-bold text-white">{day.name}</h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {day.exercises.length} exercises queued
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () =>
                          notify(
                            await startWorkoutSessionAction({
                              workoutDayId: day.id,
                              title: day.name,
                              plannedMinutes: day.estimated_minutes,
                            })
                          )
                        )
                      }
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                    >
                      <Play className="h-4 w-4" /> Start {day.name}
                    </button>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-[#1e3346] bg-[#0d1a26] p-8 text-center lg:col-span-2">
                  <Dumbbell className="mx-auto h-8 w-8 text-emerald-400" />
                  <h3 className="mt-3 text-base font-bold text-white">No active workout plan yet</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Pick a 1-tap starter plan under <strong>Plans</strong> or launch a quick
                    freestyle session below.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab("plans")}
                      className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
                    >
                      Choose Starter Plan
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () =>
                          notify(
                            await startWorkoutSessionAction({
                              title: "Freestyle Workout",
                              plannedMinutes: 35,
                            })
                          )
                        )
                      }
                      className="rounded-xl border border-[#1e3346] px-4 py-2 text-xs font-semibold text-slate-200"
                    >
                      Start Freestyle
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    Session in Progress
                  </span>
                  <h2 className="text-xl font-extrabold text-white">{activeSession.title}</h2>
                  <p className="text-xs text-slate-300">
                    {activeSession.sets.length} sets logged ·{" "}
                    {calculateSessionVolume(activeSession.sets).toLocaleString()} kg volume
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () =>
                      notify(
                        await completeWorkoutSessionAction(
                          activeSession.id,
                          activeSession.started_at
                        )
                      )
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  <CheckCircle2 className="h-4 w-4" /> Finish Workout
                </button>
              </div>

              {(activeDay?.exercises ?? []).map((pe) => {
                const baseEx = exById.get(pe.exercise_id);
                if (!baseEx) return null;
                const displayEx = swappedMap[pe.id] ?? baseEx;
                const loggedForThis = activeSession.sets.filter(
                  (s) => s.exercise_id === displayEx.id || s.exercise_name_snapshot === displayEx.name
                );
                const inp = setInputs[pe.id] ?? { reps: "10", weight: "0", rpe: "7.5" };
                const compatible = matchesEquipment(displayEx.equipment, userEquipment);

                return (
                  <div
                    key={pe.id}
                    className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-white">{displayEx.name}</h3>
                          {swappedMap[pe.id] && (
                            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-bold text-cyan-300">
                              Swapped
                            </span>
                          )}
                          {!compatible && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                              Needs gear
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Target: {pe.target_sets} × {pe.target_reps} · Rest {pe.rest_seconds}s
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSwapTarget({ ex: baseEx, mode: "runner" })}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#132433] px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-500/50"
                      >
                        <ArrowLeftRight className="h-3.5 w-3.5" /> Swap
                      </button>
                    </div>

                    {/* Logged sets */}
                    {loggedForThis.length > 0 && (
                      <div className="mt-3 space-y-1">
                        {loggedForThis.map((s) => (
                          <div
                            key={s.id}
                            className="flex items-center justify-between rounded-lg bg-[#07111a]/70 px-3 py-1.5 text-xs"
                          >
                            <span className="text-slate-300">
                              <strong className="text-emerald-400">Set {s.set_number}</strong>:{" "}
                              {s.reps} reps @ {formatWeight(Number(s.weight_kg), weightUnit)}
                              {s.rpe ? ` · RPE ${s.rpe}` : ""}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                startTransition(async () =>
                                  notify(await deleteExerciseSetAction(s.id))
                                )
                              }
                              className="text-slate-500 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Quick Set Entry */}
                    <div className="mt-3 grid grid-cols-4 gap-2">
                      <input
                        type="number"
                        placeholder="Reps"
                        value={inp.reps}
                        onChange={(e) =>
                          setSetInputs((p) => ({ ...p, [pe.id]: { ...inp, reps: e.target.value } }))
                        }
                        className={inputClass}
                      />
                      <input
                        type="number"
                        step="0.5"
                        placeholder={weightUnit}
                        value={inp.weight}
                        onChange={(e) =>
                          setSetInputs((p) => ({
                            ...p,
                            [pe.id]: { ...inp, weight: e.target.value },
                          }))
                        }
                        className={inputClass}
                      />
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        max="10"
                        placeholder="RPE"
                        value={inp.rpe}
                        onChange={(e) =>
                          setSetInputs((p) => ({ ...p, [pe.id]: { ...inp, rpe: e.target.value } }))
                        }
                        className={inputClass}
                      />
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            const res = await logExerciseSetAction({
                              sessionId: activeSession.id,
                              exerciseId: displayEx.id,
                              exerciseName: displayEx.name,
                              movementPattern: displayEx.movement_pattern,
                              setNumber: loggedForThis.length + 1,
                              reps: Number(inp.reps) || 10,
                              weightValue: Number(inp.weight) || 0,
                              weightUnit,
                              rpe: inp.rpe,
                            });
                            notify(res);
                            if (res.success) startRest(pe.rest_seconds);
                          })
                        }
                        className="rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        + Log Set
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Quick manual rest presets */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <RotateCcw className="h-3.5 w-3.5" />
                Quick rest timer:
                {[45, 60, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => startRest(sec)}
                    className="rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2.5 py-1 font-semibold text-slate-200 hover:border-emerald-500/40"
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: PLANS */}
      {tab === "plans" && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
            <h2 className="text-sm font-bold text-white">1-Tap Starter Plans</h2>
            <p className="mt-1 text-xs text-slate-400">
              Generates a complete workout plan matched to your location &amp; equipment.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {(
                [
                  ["home_full_body_3", "Home Bodyweight", "3 days · 40 min · No gear needed"],
                  ["home_dumbbells_4", "Home 5 kg Dumbbells", "4 days · 45 min · Upper / Lower"],
                  ["gym_upper_lower_4", "Gym Upper / Lower", "4 days · 60 min · Barbell & cables"],
                ] as const
              ).map(([tpl, title, sub]) => (
                <button
                  key={tpl}
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => notify(await createStarterPlanAction(tpl)))
                  }
                  className="rounded-xl border border-[#1e3346] bg-[#07111a] p-4 text-left transition-colors hover:border-emerald-500/60"
                >
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="mt-1 text-xs text-slate-400">{sub}</p>
                  <p className="mt-3 text-xs font-semibold text-emerald-400">Activate Plan →</p>
                </button>
              ))}
            </div>
          </div>

          {activePlan && (
            <div className="space-y-3">
              <div>
                <h2 className="text-lg font-bold text-white">{activePlan.name}</h2>
                <p className="text-xs text-slate-400">{activePlan.description}</p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {activePlan.days.map((day) => (
                  <div
                    key={day.id}
                    className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-white">
                        Day {day.day_number}: {day.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setAddToDayId(day.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
                      >
                        <Plus className="h-3 w-3" /> Add Exercise
                      </button>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {day.exercises.map((pe) => {
                        const ex = exById.get(pe.exercise_id);
                        return (
                          <div
                            key={pe.id}
                            className="flex items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-white">{ex?.name ?? "Exercise"}</p>
                              <p className="text-[11px] text-slate-400">
                                {pe.target_sets} × {pe.target_reps} · rest {pe.rest_seconds}s
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                startTransition(async () =>
                                  notify(await deleteWorkoutExerciseAction(pe.id))
                                )
                              }
                              className="text-slate-500 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: EXERCISE LIBRARY */}
      {tab === "library" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search squats, push-ups, rows..."
                className={cn(inputClass, "pl-9")}
              />
            </div>
            <select
              value={eqMode}
              onChange={(e) => setEqMode(e.target.value as typeof eqMode)}
              className="rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-xs text-slate-200"
            >
              <option value="all">All Equipment</option>
              <option value="mine">My Equipment</option>
              <option value="home">Home Friendly</option>
              <option value="gym">Gym Gear</option>
            </select>
            <select
              value={patternFilter}
              onChange={(e) => setPatternFilter(e.target.value)}
              className="rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-xs text-slate-200"
            >
              {MOVEMENT_PATTERNS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <select
              value={muscleFilter}
              onChange={(e) => setMuscleFilter(e.target.value)}
              className="rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-xs text-slate-200"
            >
              {MUSCLE_GROUPS.map((m) => (
                <option key={m} value={m}>
                  {m === "all" ? "All Muscles" : m.replace("_", " ")}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredExercises.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-col justify-between rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-[#132433] px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                      {ex.movement_pattern.replace("_", " ")}
                    </span>
                    <span className="text-[10px] font-semibold uppercase text-slate-500">
                      {ex.difficulty}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-white">{ex.name}</h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    {ex.instructions}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {ex.equipment.map((eq) => (
                      <span
                        key={eq}
                        className="rounded-md border border-[#1e3346] bg-[#07111a] px-1.5 py-0.5 text-[10px] text-slate-300"
                      >
                        {eq.replace(/_/g, " ")}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSwapTarget({ ex, mode: "library" })}
                  className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg border border-[#1e3346] py-1.5 text-xs font-semibold text-emerald-400 hover:border-emerald-500/50"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" /> View 3 Alternatives
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: HISTORY */}
      {tab === "history" && (
        <div className="space-y-3">
          {history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1e3346] p-8 text-center text-xs text-slate-400">
              Complete your first session to see workout history and volume stats.
            </div>
          ) : (
            history.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-white">{s.title}</h3>
                    {s.was_adapted && (
                      <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                        Adapted
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {s.local_date} · {s.actual_minutes ?? s.planned_minutes} min · {s.sets.length}{" "}
                    sets
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-emerald-400">
                    {calculateSessionVolume(s.sets).toLocaleString()} kg
                  </p>
                  <p className="text-[10px] text-slate-500">total volume</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* SWAP MODAL */}
      {swapTarget && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-lg rounded-t-2xl border border-[#1e3346] bg-[#0d1a26] p-5 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#1e3346] pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">Alternatives for {swapTarget.ex.name}</h3>
                <p className="text-[11px] text-slate-400">
                  Same movement pattern ({swapTarget.ex.movement_pattern.replace("_", " ")}) —
                  your gear ranked first
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {swapAlternatives.map((alt) => (
                <div
                  key={alt.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#1e3346] bg-[#07111a]/80 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-white">{alt.name}</p>
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 text-[10px] font-bold",
                          alt.compatible
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-slate-700/40 text-slate-400"
                        )}
                      >
                        {alt.compatible ? "Your gear" : "Other gear"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {alt.equipment.map((e) => e.replace(/_/g, " ")).join(", ")}
                    </p>
                  </div>
                  {swapTarget.mode === "runner" && activeDay && (
                    <button
                      type="button"
                      onClick={() => {
                        const pe = activeDay.exercises.find(
                          (x) => x.exercise_id === swapTarget.ex.id
                        );
                        if (pe) {
                          setSwappedMap((p) => ({ ...p, [pe.id]: alt }));
                        }
                        setSwapTarget(null);
                      }}
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
                    >
                      Use
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ADD EXERCISE TO PLAN DAY MODAL */}
      {addToDayId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-t-2xl border border-[#1e3346] bg-[#0d1a26] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#1e3346] px-5 py-3">
              <h3 className="text-sm font-bold text-white">Add Exercise to Day</h3>
              <button type="button" onClick={() => setAddToDayId(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-4">
              {exercises.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      notify(
                        await addWorkoutExerciseAction({
                          workoutDayId: addToDayId,
                          exerciseId: ex.id,
                          targetSets: 3,
                          targetReps: "8-12",
                          restSeconds: 75,
                        })
                      );
                      setAddToDayId(null);
                    })
                  }
                  className="flex w-full items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3 py-2 text-left hover:border-emerald-500/50"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">{ex.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {ex.muscle_group.replace("_", " ")} ·{" "}
                      {ex.equipment.map((e) => e.replace(/_/g, " ")).join(", ")}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-emerald-400">+ Add</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
