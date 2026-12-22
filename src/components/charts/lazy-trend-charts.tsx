"use client";

import dynamic from "next/dynamic";
import type { TrendPoint } from "@/components/charts/trend-charts";

const DynamicTrendCharts = dynamic(
  () => import("@/components/charts/trend-charts").then((m) => m.TrendCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-60 animate-pulse rounded-2xl border border-[#1e3346] bg-[#0d1a26]/70"
          />
        ))}
      </div>
    ),
  }
);

interface LazyTrendChartsProps {
  weightUnit: string;
  circumferenceUnit: string;
  stepsTarget: number;
  proteinTarget: number;
  weightTrend: TrendPoint[];
  waistTrend: TrendPoint[];
  stepsTrend: TrendPoint[];
  proteinTrend: TrendPoint[];
}

export function LazyTrendCharts(props: LazyTrendChartsProps) {
  return <DynamicTrendCharts {...props} />;
}
