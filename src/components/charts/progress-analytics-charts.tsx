"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { displayLengthValue, displayWeightValue, type LengthUnit, type WeightUnit } from "@/lib/units";
import { buildMeasurementSeries, type PatternPoint } from "@/modules/workouts/analytics";
import { MEASUREMENT_TYPES } from "@/modules/fitness/schemas";
import { MOVEMENT_PATTERNS } from "@/modules/workouts/schemas";

interface AnalyticsChartsProps {
  weightUnit: WeightUnit;
  circumferenceUnit: LengthUnit;
  measurements: Array<{ measurement_type: string; value_cm: number; local_date: string }>;
  strengthByPattern: Record<string, PatternPoint[]>;
}

const tooltipStyle = {
  backgroundColor: "#0d1a26",
  border: "1px solid #1e3346",
  borderRadius: "10px",
  fontSize: "12px",
  color: "#f8fafc",
};

export function ProgressAnalyticsCharts({
  weightUnit,
  circumferenceUnit,
  measurements,
  strengthByPattern,
}: AnalyticsChartsProps) {
  const [selectedPart, setSelectedPart] = useState("waist");
  const availablePatterns = Object.keys(strengthByPattern);
  const [selectedPattern, setSelectedPattern] = useState(availablePatterns[0] ?? "h_push");

  const measurementData = useMemo(
    () =>
      buildMeasurementSeries(measurements, selectedPart).map((p) => ({
        date: p.date.slice(5),
        value: displayLengthValue(p.valueCm, circumferenceUnit),
      })),
    [measurements, selectedPart, circumferenceUnit]
  );

  const strengthData = useMemo(
    () =>
      (strengthByPattern[selectedPattern] ?? []).map((p) => ({
        date: p.date.slice(5),
        value: displayWeightValue(p.best1RMKg, weightUnit),
        reps: p.topReps,
      })),
    [strengthByPattern, selectedPattern, weightUnit]
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Multi-Measurement Trend */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Body Part Trend ({circumferenceUnit})</h3>
            <p className="text-[11px] text-slate-400">Pick any measurement to inspect progress</p>
          </div>
          <select
            value={selectedPart}
            onChange={(e) => setSelectedPart(e.target.value)}
            className="rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-xs text-slate-200"
          >
            {MEASUREMENT_TYPES.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        {measurementData.length < 2 ? (
          <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[#1e3346] text-xs text-slate-500">
            Log 2+ {selectedPart} entries to draw its chart.
          </div>
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={measurementData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3346" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={10} />
                <YAxis domain={["dataMin - 0.5", "dataMax + 0.5"]} stroke="#64748b" fontSize={10} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={`${selectedPart} (${circumferenceUnit})`}
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#22d3ee" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Strength Progression by Movement Pattern */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white">Strength Trend ({weightUnit} est. 1RM)</h3>
            <p className="text-[11px] text-slate-400">
              Tracked by movement pattern for Gym ↔ Home continuity
            </p>
          </div>
          <select
            value={selectedPattern}
            onChange={(e) => setSelectedPattern(e.target.value)}
            className="rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-xs text-slate-200"
          >
            {MOVEMENT_PATTERNS.filter((p) => p.value !== "all").map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        {strengthData.length < 2 ? (
          <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[#1e3346] text-xs text-slate-500">
            Log sets with weight across 2+ sessions to view progression.
          </div>
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={strengthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3346" />
                <XAxis dataKey="date" stroke="#64748b" fontSize={10} />
                <YAxis domain={["dataMin - 2", "dataMax + 2"]} stroke="#64748b" fontSize={10} width={38} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={`Est. 1RM (${weightUnit})`}
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#10b981" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
