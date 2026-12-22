"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface TrendPoint {
  date: string;
  value: number;
}

interface TrendChartsProps {
  weightUnit: string;
  circumferenceUnit: string;
  stepsTarget: number;
  proteinTarget: number;
  weightTrend: TrendPoint[];
  waistTrend: TrendPoint[];
  stepsTrend: TrendPoint[];
  proteinTrend: TrendPoint[];
}

const tooltipStyle = {
  backgroundColor: "#0d1a26",
  border: "1px solid #1e3346",
  borderRadius: "10px",
  fontSize: "12px",
  color: "#f8fafc",
};

function shortDate(d: string) {
  return d.length >= 10 ? d.slice(5) : d;
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-[#1e3346] text-xs text-slate-500">
      {message}
    </div>
  );
}

export function TrendCharts({
  weightUnit,
  circumferenceUnit,
  stepsTarget,
  proteinTarget,
  weightTrend,
  waistTrend,
  stepsTrend,
  proteinTrend,
}: TrendChartsProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Weight Trend */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <h3 className="text-sm font-bold text-white">Weight Trend ({weightUnit})</h3>
        <p className="mb-3 text-[11px] text-slate-400">Latest check-ins over time</p>
        {weightTrend.length < 2 ? (
          <EmptyChart message="Log 2+ weigh-ins in Progress to draw your trend." />
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weightTrend}>
                <defs>
                  <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3346" />
                <XAxis dataKey="date" tickFormatter={shortDate} stroke="#64748b" fontSize={10} />
                <YAxis domain={["dataMin - 1", "dataMax + 1"]} stroke="#64748b" fontSize={10} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="value"
                  name={`Weight (${weightUnit})`}
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="url(#weightFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Waist Trend */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <h3 className="text-sm font-bold text-white">Waist Trend ({circumferenceUnit})</h3>
        <p className="mb-3 text-[11px] text-slate-400">Key body recomposition signal</p>
        {waistTrend.length < 2 ? (
          <EmptyChart message="Log 2+ waist entries in Progress to view your curve." />
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={waistTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3346" />
                <XAxis dataKey="date" tickFormatter={shortDate} stroke="#64748b" fontSize={10} />
                <YAxis domain={["dataMin - 0.5", "dataMax + 0.5"]} stroke="#64748b" fontSize={10} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="value"
                  name={`Waist (${circumferenceUnit})`}
                  stroke="#22d3ee"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "#22d3ee" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Daily Steps Trend */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <h3 className="text-sm font-bold text-white">Daily Steps (Last 14 Days)</h3>
        <p className="mb-3 text-[11px] text-slate-400">
          Target line: {stepsTarget.toLocaleString()} steps/day
        </p>
        {stepsTrend.length === 0 ? (
          <EmptyChart message="Log your steps above to start building your trend." />
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stepsTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3346" />
                <XAxis dataKey="date" tickFormatter={shortDate} stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} width={40} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={stepsTarget} stroke="#10b981" strokeDasharray="4 4" />
                <Bar dataKey="value" name="Steps" fill="#10b981" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Daily Protein Trend */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <h3 className="text-sm font-bold text-white">Daily Protein (g)</h3>
        <p className="mb-3 text-[11px] text-slate-400">
          Target line: {proteinTarget}g/day
        </p>
        {proteinTrend.length === 0 ? (
          <EmptyChart message="Log meals in Nutrition to track protein consistency." />
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={proteinTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e3346" />
                <XAxis dataKey="date" tickFormatter={shortDate} stroke="#64748b" fontSize={10} />
                <YAxis stroke="#64748b" fontSize={10} width={36} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine y={proteinTarget} stroke="#22d3ee" strokeDasharray="4 4" />
                <Bar dataKey="value" name="Protein (g)" fill="#22d3ee" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
