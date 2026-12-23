"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Dumbbell,
  Footprints,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  Ruler,
  Scale,
  Target,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import {
  createGoalAction,
  deleteGoalAction,
  setGoalStatusAction,
  updateGoalAction,
  type GoalActionResult,
} from "@/app/(app)/progress/goals-actions";
import {
  computeGoalProgressPct,
  GOAL_TYPE_META,
  GOAL_TYPES,
  type GoalStatus,
  type ManagedGoalType,
} from "@/modules/fitness/goals";
import { cn } from "@/lib/utils";

export interface FitnessGoalDTO {
  id: string;
  goal_type: string;
  title: string;
  start_value: number | null;
  current_value: number | null;
  target_value: number;
  unit: string;
  deadline: string | null;
  status: GoalStatus;
  notes: string;
}

function GoalIcon({ type }: { type: string }) {
  if (type === "daily_steps") return <Footprints className="h-3.5 w-3.5 text-emerald-400" />;
  if (type === "dumbbell_weight" || type === "weekly_workouts")
    return <Dumbbell className="h-3.5 w-3.5 text-cyan-400" />;
  if (type === "waist_target") return <Ruler className="h-3.5 w-3.5 text-teal-400" />;
  if (type === "target_weight") return <Scale className="h-3.5 w-3.5 text-emerald-400" />;
  return <Target className="h-3.5 w-3.5 text-amber-400" />;
}

export function GoalsPanel({
  goals,
  latestWeightKg,
}: {
  goals: FitnessGoalDTO[];
  latestWeightKg: number | null;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<"active" | "achieved" | "all">("active");
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // New goal form state
  const [newType, setNewType] = useState<ManagedGoalType>("dumbbell_weight");
  const [newTitle, setNewTitle] = useState("");
  const [newStart, setNewStart] = useState("");
  const [newCurrent, setNewCurrent] = useState("");
  const [newTarget, setNewTarget] = useState("10");
  const [newUnit, setNewUnit] = useState("kg");
  const [newDeadline, setNewDeadline] = useState("");
  const [newNotes, setNewNotes] = useState("");

  // Edit goal form state
  const [editTitle, setEditTitle] = useState("");
  const [editType, setEditType] = useState<string>("custom");
  const [editStart, setEditStart] = useState("");
  const [editCurrent, setEditCurrent] = useState("");
  const [editTarget, setEditTarget] = useState("");
  const [editUnit, setEditUnit] = useState("");
  const [editDeadline, setEditDeadline] = useState("");
  const [editStatus, setEditStatus] = useState<GoalStatus>("active");
  const [editNotes, setEditNotes] = useState("");

  function notify(res: GoalActionResult) {
    if (res.error) setToast({ type: "err", text: res.error });
    else if (res.success) setToast({ type: "ok", text: res.success });
    router.refresh();
  }

  function pickPreset(type: ManagedGoalType) {
    const meta = GOAL_TYPE_META[type];
    setNewType(type);
    setNewUnit(meta.defaultUnit);
    setNewTarget(String(meta.exampleTarget));
    if (type === "target_weight" && latestWeightKg !== null) {
      setNewStart(String(latestWeightKg));
      setNewCurrent(String(latestWeightKg));
    }
    if (!newTitle) setNewTitle(meta.placeholderTitle);
  }

  function openEdit(g: FitnessGoalDTO) {
    setEditingId(g.id);
    setEditType(g.goal_type);
    setEditTitle(g.title || GOAL_TYPE_META[g.goal_type]?.label || "Fitness Goal");
    setEditStart(g.start_value !== null ? String(g.start_value) : "");
    setEditCurrent(g.current_value !== null ? String(g.current_value) : "");
    setEditTarget(String(g.target_value));
    setEditUnit(g.unit);
    setEditDeadline(g.deadline ?? "");
    setEditStatus(g.status);
    setEditNotes(g.notes ?? "");
  }

  function handleCreate() {
    startTransition(async () => {
      const res = await createGoalAction({
        goalType: newType,
        title: newTitle || GOAL_TYPE_META[newType].placeholderTitle,
        startValue: newStart,
        currentValue: newCurrent || newStart,
        targetValue: newTarget,
        unit: newUnit,
        deadline: newDeadline || null,
        notes: newNotes,
      });
      notify(res);
      if (!res.error) {
        setShowAdd(false);
        setNewTitle("");
        setNewStart("");
        setNewCurrent("");
        setNewDeadline("");
        setNewNotes("");
      }
    });
  }

  function handleSaveEdit(id: string) {
    startTransition(async () => {
      const res = await updateGoalAction({
        id,
        goalType: GOAL_TYPES.includes(editType as ManagedGoalType) ? editType : "custom",
        title: editTitle,
        startValue: editStart,
        currentValue: editCurrent,
        targetValue: editTarget,
        unit: editUnit,
        deadline: editDeadline || null,
        status: editStatus,
        notes: editNotes,
      });
      notify(res);
      if (!res.error) setEditingId(null);
    });
  }

  const activeCount = goals.filter((g) => g.status === "active").length;
  const achievedCount = goals.filter((g) => g.status === "achieved").length;
  const filtered = goals.filter((g) => {
    if (filter === "all") return true;
    if (filter === "achieved") return g.status === "achieved";
    return g.status === "active" || g.status === "paused";
  });

  return (
    <section className="space-y-4 rounded-2xl border border-[#1e3346] bg-[#0d1a26]/90 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Trophy className="h-3.5 w-3.5" />
            My Personal Goals ({activeCount} active)
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Track unlimited goals — weight, footsteps, dumbbell weights, weekly workouts, waist, or
            anything custom. Edit or delete anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400"
        >
          {showAdd ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showAdd ? "Cancel" : "New Goal"}
        </button>
      </div>

      {toast && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium",
            toast.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          )}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Create New Goal Form */}
      {showAdd && (
        <div className="space-y-3 rounded-2xl border border-emerald-500/30 bg-[#07111a]/80 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Pick Goal Type
          </p>
          <div className="flex flex-wrap gap-1.5">
            {GOAL_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => pickPreset(t)}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors",
                  newType === t
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                    : "border-[#1e3346] bg-[#0d1a26] text-slate-400 hover:text-white"
                )}
              >
                {GOAL_TYPE_META[t].label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-400">Goal Title</label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={GOAL_TYPE_META[newType].placeholderTitle}
                className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Target Value</label>
              <input
                type="number"
                step="any"
                value={newTarget}
                onChange={(e) => setNewTarget(e.target.value)}
                className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Unit</label>
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="kg / steps / reps"
                className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Starting Value <span className="text-slate-600">(optional)</span>
              </label>
              <input
                type="number"
                step="any"
                value={newStart}
                onChange={(e) => setNewStart(e.target.value)}
                placeholder="e.g., 5"
                className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Current Value <span className="text-slate-600">(optional)</span>
              </label>
              <input
                type="number"
                step="any"
                value={newCurrent}
                onChange={(e) => setNewCurrent(e.target.value)}
                placeholder="e.g., 7.5"
                className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Deadline <span className="text-slate-600">(optional)</span>
              </label>
              <input
                type="date"
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
                className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Note <span className="text-slate-600">(optional)</span>
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="e.g., 3x12 clean reps"
                className="w-full rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={isPending || !newTarget}
            onClick={handleCreate}
            className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {isPending ? "Saving..." : "Save Goal"}
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["active", `Active (${activeCount})`],
            ["achieved", `Achieved (${achievedCount})`],
            ["all", `All (${goals.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={cn(
              "rounded-lg px-3 py-1 text-xs font-semibold transition-colors",
              filter === key
                ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
                : "bg-[#07111a] text-slate-400 hover:text-white"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Goals Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#1e3346] bg-[#07111a]/40 p-6 text-center text-xs text-slate-400">
          No goals in this view yet. Click <strong>New Goal</strong> to add steps, dumbbell weights,
          workouts/week, or weight targets!
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filtered.map((g) => {
            const pct = computeGoalProgressPct({
              goalType: g.goal_type,
              startValue: g.start_value,
              currentValue: g.current_value,
              targetValue: g.target_value,
              status: g.status,
            });
            const isEditing = editingId === g.id;
            const metaLabel = GOAL_TYPE_META[g.goal_type]?.label ?? g.goal_type.replace("_", " ");

            return (
              <div
                key={g.id}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  g.status === "achieved"
                    ? "border-emerald-500/40 bg-emerald-500/5"
                    : "border-[#1e3346] bg-[#07111a]/70"
                )}
              >
                {isEditing ? (
                  <div className="space-y-2.5 text-xs">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#1e3346] bg-[#0d1a26] px-3 py-1.5 font-semibold text-white"
                    />
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div>
                        <label className="text-[10px] text-slate-500">Start</label>
                        <input
                          type="number"
                          step="any"
                          value={editStart}
                          onChange={(e) => setEditStart(e.target.value)}
                          className="w-full rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2 py-1 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500">Current</label>
                        <input
                          type="number"
                          step="any"
                          value={editCurrent}
                          onChange={(e) => setEditCurrent(e.target.value)}
                          className="w-full rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2 py-1 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500">Target</label>
                        <input
                          type="number"
                          step="any"
                          value={editTarget}
                          onChange={(e) => setEditTarget(e.target.value)}
                          className="w-full rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2 py-1 text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500">Unit</label>
                        <input
                          type="text"
                          value={editUnit}
                          onChange={(e) => setEditUnit(e.target.value)}
                          className="w-full rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2 py-1 text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={editDeadline}
                        onChange={(e) => setEditDeadline(e.target.value)}
                        className="rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2 py-1 text-white"
                      />
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as GoalStatus)}
                        className="rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2 py-1 text-white"
                      >
                        <option value="active">Active</option>
                        <option value="paused">Paused</option>
                        <option value="achieved">Achieved</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Notes (optional)"
                      className="w-full rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2.5 py-1 text-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleSaveEdit(g.id)}
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-lg border border-[#1e3346] px-3 py-1.5 text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#132433]">
                          <GoalIcon type={g.goal_type} />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-white">
                            {g.title || metaLabel}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {metaLabel}
                            {g.deadline ? ` · by ${g.deadline}` : ""}
                            {g.status === "paused" ? " · Paused" : ""}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-sm font-extrabold tabular-nums text-emerald-300">
                        {pct}%
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between text-xs tabular-nums">
                      <span className="text-slate-400">
                        Current:{" "}
                        <strong className="text-white">
                          {g.current_value !== null ? `${g.current_value} ${g.unit}` : "Not set"}
                        </strong>
                      </span>
                      <span className="text-slate-400">
                        Target:{" "}
                        <strong className="text-emerald-300">
                          {g.target_value} {g.unit}
                        </strong>
                      </span>
                    </div>

                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#132433]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {g.notes && (
                      <p className="mt-2 text-[11px] text-slate-400">{g.notes}</p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-emerald-500/40"
                      >
                        <Pencil className="h-3 w-3" /> Edit / Update
                      </button>

                      {g.status !== "achieved" ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(await setGoalStatusAction(g.id, "achieved"))
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Achieved
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(await setGoalStatusAction(g.id, "active"))
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2.5 py-1 text-[11px] font-semibold text-slate-300"
                        >
                          <PlayCircle className="h-3 w-3" /> Reopen
                        </button>
                      )}

                      {g.status === "active" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(await setGoalStatusAction(g.id, "paused"))
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                          title="Pause goal"
                        >
                          <PauseCircle className="h-3 w-3" />
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => notify(await deleteGoalAction(g.id)))
                        }
                        className="ml-auto rounded-lg border border-[#1e3346] p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                        title="Delete goal"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
