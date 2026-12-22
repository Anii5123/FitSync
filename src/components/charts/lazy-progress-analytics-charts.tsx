"use client";

import dynamic from "next/dynamic";
import type { LengthUnit, WeightUnit } from "@/lib/units";
import type { PatternPoint } from "@/modules/workouts/analytics";

const DynamicCharts = dynamic(
  () =>
    import("@/components/charts/progress-analytics-charts").then(
      (m) => m.ProgressAnalyticsCharts
    ),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-60 animate-pulse rounded-2xl border border-[#1e3346] bg-[#0d1a26]/70" />
        <div className="h-60 animate-pulse rounded-2xl border border-[#1e3346] bg-[#0d1a26]/70" />
      </div>
    ),
  }
);

export function LazyProgressAnalyticsCharts(props: {
  weightUnit: WeightUnit;
  circumferenceUnit: LengthUnit;
  measurements: Array<{ measurement_type: string; value_cm: number; local_date: string }>;
  strengthByPattern: Record<string, PatternPoint[]>;
}) {
  return <DynamicCharts {...props} />;
}
