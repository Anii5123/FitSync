"use client";

import { useActionState, useState, useTransition } from "react";
import { Flag, Plus, Ruler, Scale, Trash2 } from "lucide-react";
import {
  createBaselineAction,
  deleteMeasurementAction,
  deleteWeightLogAction,
  logMeasurementAction,
  logWeightAction,
  updateUnitPrefsAction,
  type ActionState,
} from "@/app/(app)/progress/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";
import {
  displayLengthValue,
  displayWeightValue,
  formatLength,
  formatWeight,
  type LengthUnit,
  type UnitPreferences,
  type WeightUnit,
} from "@/lib/units";
import { MEASUREMENT_TYPES } from "@/modules/fitness/schemas";

export interface WeightLogRow {
  id: string;
  weight_kg: number;
  local_date: string;
  note: string;
}

export interface MeasurementRow {
  id: string;
  measurement_type: string;
  value_cm: number;
  local_date: string;
  note: string;
}

export interface BaselineRow {
  id: string;
  label: string;
  start_date: string;
  starting_weight_kg: number;
  starting_waist_cm: number | null;
  target_weight_kg: number;
  daily_steps_target: number;
  workouts_per_week: number;
  notes: string;
}

interface ProgressClientProps {
  today: string;
  initialUnits: UnitPreferences;
  baselines: BaselineRow[];
  weightLogs: WeightLogRow[];
  measurements: MeasurementRow[];
}

const emptyState: ActionState = {};

export function ProgressClient({
  today,
  initialUnits,
  baselines,
  weightLogs,
  measurements,
}: ProgressClientProps) {
  const [units, setUnits] = useState<UnitPreferences>(initialUnits);
  const [weightState, weightAction] = useActionState(logWeightAction, emptyState);
  const [measState, measAction] = useActionState(logMeasurementAction, emptyState);
  const [baseState, baseAction] = useActionState(createBaselineAction, emptyState);
  const [showNewBaseline, setShowNewBaseline] = useState(false);
  const [isUnitPending, startUnitTransition] = useTransition();

  const originalBaseline = baselines[baselines.length - 1] ?? null;
  const latestWeight = weightLogs[0] ?? null;
  const latestWaist = measurements.find((m) => m.measurement_type === "waist") ?? null;

  const weightDeltaKg =
    originalBaseline && latestWeight
      ? Number(latestWeight.weight_kg) - Number(originalBaseline.starting_weight_kg)
      : null;

  const waistDeltaCm =
    originalBaseline?.starting_waist_cm && latestWaist
      ? Number(latestWaist.value_cm) - Number(originalBaseline.starting_waist_cm)
      : null;

  function changeUnits(next: {
    weight?: WeightUnit;
    height?: LengthUnit;
    circumference?: LengthUnit;
  }) {
    const merged = {
      weight: next.weight ?? units.weight,
      height: next.height ?? units.height,
      circumference: next.circumference ?? units.circumference,
      water: units.water,
    };
    setUnits(merged);
    startUnitTransition(async () => {
      await updateUnitPrefsAction({
        weight: merged.weight,
        height: merged.height,
        circumference: merged.circumference,
      });
    });
  }

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500";

  return (
    <div className="space-y-6">
      {/* Header + Unit Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Body Progress &amp; Baselines
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track weight, waist, and measurements over time against your preserved baseline
            snapshots.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#1e3346] bg-[#0d1a26] p-1.5 text-xs">
          <span className="px-1.5 text-slate-400">Weight:</span>
          {(["kg", "lb"] as const).map((u) => (
            <button
              key={u}
              type="button"
              disabled={isUnitPending}
              onClick={() => changeUnits({ weight: u })}
              className={cn(
                "rounded-md px-2 py-1 font-semibold transition-colors",
                units.weight === u ? "bg-emerald-500 text-slate-950" : "text-slate-300"
              )}
            >
              {u}
            </button>
          ))}
          <span className="ml-1 border-l border-[#1e3346] pl-2.5 text-slate-400">Body:</span>
          {(["in", "cm"] as const).map((u) => (
            <button
              key={u}
              type="button"
              disabled={isUnitPending}
              onClick={() => changeUnits({ circumference: u })}
              className={cn(
                "rounded-md px-2 py-1 font-semibold transition-colors",
                units.circumference === u ? "bg-emerald-500 text-slate-950" : "text-slate-300"
              )}
            >
              {u}
            </button>
          ))}
        </div>
      </div>

      {/* Snapshot KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <p className="text-xs font-medium text-slate-400">Latest Weight</p>
          <p className="mt-1 text-2xl font-extrabold text-white">
            {latestWeight ? formatWeight(Number(latestWeight.weight_kg), units.weight) : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {weightDeltaKg !== null ? (
              <span className={weightDeltaKg <= 0 ? "text-emerald-400" : "text-cyan-400"}>
                {weightDeltaKg > 0 ? "+" : ""}
                {displayWeightValue(weightDeltaKg, units.weight)} {units.weight} vs start
              </span>
            ) : (
              "Log your first weigh-in below"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <p className="text-xs font-medium text-slate-400">Latest Waist</p>
          <p className="mt-1 text-2xl font-extrabold text-white">
            {latestWaist
              ? formatLength(Number(latestWaist.value_cm), units.circumference)
              : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {waistDeltaCm !== null ? (
              <span className={waistDeltaCm <= 0 ? "text-emerald-400" : "text-amber-400"}>
                {waistDeltaCm > 0 ? "+" : ""}
                {displayLengthValue(waistDeltaCm, units.circumference)} {units.circumference} vs
                start
              </span>
            ) : (
              "Add a waist entry to track fat loss"
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <p className="text-xs font-medium text-slate-400">Saved Baselines</p>
          <p className="mt-1 text-2xl font-extrabold text-white">{baselines.length}</p>
          <p className="mt-1 text-xs text-slate-400">
            {originalBaseline
              ? `Target: ${formatWeight(Number(originalBaseline.target_weight_kg), units.weight)}`
              : "Complete onboarding to lock baseline"}
          </p>
        </div>
      </div>

      {/* Quick Log Forms */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Scale className="h-4 w-4 text-emerald-400" /> Quick Log Weight
          </h2>
          {weightState.error && (
            <p className="mt-2 text-xs text-red-400">{weightState.error}</p>
          )}
          {weightState.success && (
            <p className="mt-2 text-xs text-emerald-400">{weightState.success}</p>
          )}
          <form action={weightAction} className="mt-4 grid gap-3 sm:grid-cols-3">
            <input type="hidden" name="unit" value={units.weight} />
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Weight ({units.weight})
              </label>
              <input
                name="value"
                type="number"
                step="0.1"
                required
                placeholder={units.weight === "kg" ? "69.2" : "152.5"}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Date</label>
              <input name="localDate" type="date" defaultValue={today} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Note</label>
              <input name="note" type="text" placeholder="Morning fasted" className={inputClass} />
            </div>
            <div className="sm:col-span-3">
              <SubmitButton pendingText="Saving weight...">Save weight log</SubmitButton>
            </div>
          </form>
        </div>

        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Ruler className="h-4 w-4 text-cyan-400" /> Quick Log Measurement
          </h2>
          {measState.error && <p className="mt-2 text-xs text-red-400">{measState.error}</p>}
          {measState.success && (
            <p className="mt-2 text-xs text-emerald-400">{measState.success}</p>
          )}
          <form action={measAction} className="mt-4 grid gap-3 sm:grid-cols-3">
            <input type="hidden" name="unit" value={units.circumference} />
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Body part</label>
              <select name="measurementType" defaultValue="waist" className={inputClass}>
                {MEASUREMENT_TYPES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Value ({units.circumference})
              </label>
              <input
                name="value"
                type="number"
                step="0.1"
                required
                placeholder={units.circumference === "in" ? "34.5" : "88"}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Date</label>
              <input name="localDate" type="date" defaultValue={today} className={inputClass} />
            </div>
            <div className="sm:col-span-3">
              <SubmitButton pendingText="Saving measurement...">Save measurement</SubmitButton>
            </div>
          </form>
        </div>
      </div>

      {/* Baseline Snapshots (append-only) */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Flag className="h-4 w-4 text-emerald-400" /> Fitness Baseline Snapshots
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Snapshots are append-only so your original starting point is never lost.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNewBaseline((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e3346] bg-[#132433] px-3 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:border-emerald-500/50"
          >
            <Plus className="h-3.5 w-3.5" /> New Snapshot
          </button>
        </div>

        {showNewBaseline && (
          <form
            action={baseAction}
            className="mt-4 grid gap-3 rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-4 sm:grid-cols-3"
          >
            <input type="hidden" name="weightUnit" value={units.weight} />
            <input type="hidden" name="circumferenceUnit" value={units.circumference} />
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Snapshot label</label>
              <input
                name="label"
                required
                placeholder="Quarter 2 Check-in"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Starting weight ({units.weight})
              </label>
              <input
                name="startingWeightValue"
                type="number"
                step="0.1"
                required
                defaultValue={
                  latestWeight
                    ? displayWeightValue(Number(latestWeight.weight_kg), units.weight)
                    : ""
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Target weight ({units.weight})
              </label>
              <input
                name="targetWeightValue"
                type="number"
                step="0.1"
                required
                defaultValue={
                  baselines[0]
                    ? displayWeightValue(Number(baselines[0].target_weight_kg), units.weight)
                    : ""
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">
                Waist ({units.circumference}, optional)
              </label>
              <input
                name="startingWaistValue"
                type="number"
                step="0.1"
                defaultValue={
                  latestWaist
                    ? displayLengthValue(Number(latestWaist.value_cm), units.circumference)
                    : ""
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Daily steps</label>
              <input
                name="dailyStepsTarget"
                type="number"
                step="500"
                defaultValue={baselines[0]?.daily_steps_target ?? 8000}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Workouts/week</label>
              <input
                name="workoutsPerWeek"
                type="number"
                min={1}
                max={7}
                defaultValue={baselines[0]?.workouts_per_week ?? 4}
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-3">
              {baseState.error && <p className="mb-2 text-xs text-red-400">{baseState.error}</p>}
              {baseState.success && (
                <p className="mb-2 text-xs text-emerald-400">{baseState.success}</p>
              )}
              <SubmitButton pendingText="Saving snapshot...">Save baseline snapshot</SubmitButton>
            </div>
          </form>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {baselines.length === 0 ? (
            <p className="text-xs text-slate-500">No baseline snapshots saved yet.</p>
          ) : (
            baselines.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-white">{b.label}</span>
                  <span className="text-[11px] text-slate-500">{b.start_date}</span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1 text-slate-300">
                  <span>Start: {formatWeight(Number(b.starting_weight_kg), units.weight)}</span>
                  <span>Target: {formatWeight(Number(b.target_weight_kg), units.weight)}</span>
                  <span>
                    Waist:{" "}
                    {b.starting_waist_cm
                      ? formatLength(Number(b.starting_waist_cm), units.circumference)
                      : "—"}
                  </span>
                  <span>
                    {b.daily_steps_target.toLocaleString()} steps · {b.workouts_per_week}x/wk
                  </span>
                </div>
                {b.notes && <p className="mt-1.5 text-[11px] text-slate-500">{b.notes}</p>}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Histories */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <h2 className="text-sm font-bold text-white">Weight History</h2>
          <div className="mt-3 space-y-2">
            {weightLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No weight entries yet.</p>
            ) : (
              weightLogs.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">
                      {formatWeight(Number(w.weight_kg), units.weight)}
                    </span>
                    <span className="ml-2 text-slate-400">{w.local_date}</span>
                    {w.note && <p className="mt-0.5 text-[11px] text-slate-500">{w.note}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label="Delete weight log"
                    onClick={() => deleteWeightLogAction(w.id)}
                    className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <h2 className="text-sm font-bold text-white">Body Measurements History</h2>
          <div className="mt-3 space-y-2">
            {measurements.length === 0 ? (
              <p className="text-xs text-slate-500">No body measurements logged yet.</p>
            ) : (
              measurements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="rounded bg-[#132433] px-1.5 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                      {m.measurement_type}
                    </span>
                    <span className="ml-2 font-bold text-white">
                      {formatLength(Number(m.value_cm), units.circumference)}
                    </span>
                    <span className="ml-2 text-slate-400">{m.local_date}</span>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete measurement"
                    onClick={() => deleteMeasurementAction(m.id)}
                    className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
