import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Activity,
  BarChart3,
  Droplets,
  Dumbbell,
  Flame,
  MailCheck,
  Moon,
  Scale,
  Settings,
  Sparkles,
  Utensils,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { DEFAULT_TIMEZONE, getLocalDateString } from "@/lib/dates";
import { loadUserPeriodReport } from "@/modules/reports/loader";
import { PrintReportButton } from "@/components/reports/print-report-button";

export const dynamic = "force-dynamic";

function formatSigned(val: number | null, unit: string): string {
  if (val === null) return "—";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val} ${unit}`;
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const params = await searchParams;
  const periodDays = params.range === "30" ? 30 : 7;

  const supabase = await createClient();
  const [{ data: profile }, { data: fitness }, { data: recentDigests }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, timezone, unit_prefs_json, organization_id")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("fitness_profiles")
      .select("daily_steps_target, workouts_per_week")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("digest_logs")
      .select("id, week_start, week_end, status, sent_at")
      .eq("user_id", user.id)
      .order("sent_at", { ascending: false })
      .limit(5),
  ]);

  let orgBrand: { name: string; logoUrl: string | null } | null = null;
  if (profile?.organization_id) {
    const { data: orgRow } = await supabase
      .from("organizations")
      .select("name, logo_url")
      .eq("id", profile.organization_id)
      .maybeSingle();
    if (orgRow?.name) {
      orgBrand = { name: orgRow.name, logoUrl: orgRow.logo_url ?? null };
    }
  }

  const tz = profile?.timezone ?? DEFAULT_TIMEZONE;
  const endDate = getLocalDateString(new Date(), tz);
  const unitPrefs = (profile?.unit_prefs_json ?? {}) as { circumference?: string };
  const useInches = unitPrefs.circumference === "in";

  const report = await loadUserPeriodReport({
    supabase,
    userId: user.id,
    endDate,
    periodDays,
    dailyStepsTarget: fitness?.daily_steps_target ?? 8000,
    workoutsPerWeekTarget: fitness?.workouts_per_week ?? 4,
  });

  const waistDeltaDisplay =
    report.waistDeltaCm === null
      ? "—"
      : useInches
        ? formatSigned(Math.round((report.waistDeltaCm / 2.54) * 10) / 10, "in")
        : formatSigned(report.waistDeltaCm, "cm");

  return (
    <div className="space-y-6">
      {/* White-Label Branded Print Letterhead (PDF export) */}
      <div className="hidden items-center justify-between border-b border-slate-300 pb-4 print:flex">
        <div className="flex items-center gap-3">
          {orgBrand?.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={orgBrand.logoUrl} alt={orgBrand.name} className="h-9 w-9 rounded object-cover" />
          )}
          <div>
            <p className="text-lg font-extrabold text-black">
              {orgBrand?.name ?? "FitSync Transformation Report"}
            </p>
            <p className="text-xs text-slate-600">
              Athlete: {profile?.full_name || user.email} · {report.startDate} → {report.endDate}
            </p>
          </div>
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Powered by FitSync
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <BarChart3 className="h-3.5 w-3.5" />
            Fitness Reports
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">
            {periodDays === 30 ? "Monthly Report (30 days)" : "Weekly Report (7 days)"}
          </h1>
          <p className="text-xs text-slate-400">
            {report.startDate} → {report.endDate} ({tz})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex rounded-lg border border-[#1e3346] bg-[#0d1a26] p-1">
            <Link
              href="/reports?range=7"
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                periodDays === 7
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              7 days
            </Link>
            <Link
              href="/reports?range=30"
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                periodDays === 30
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              30 days
            </Link>
          </div>
          <PrintReportButton />
          <Link
            href="/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <Settings className="h-3.5 w-3.5" />
            Digest Prefs
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={<Activity className="h-4 w-4 text-emerald-400" />}
          label="Avg Daily Steps"
          value={report.avgSteps.toLocaleString("en-IN")}
          sub={`${report.totalSteps.toLocaleString("en-IN")} total · ${report.daysLoggedSteps}d logged`}
        />
        <StatCard
          icon={<Dumbbell className="h-4 w-4 text-sky-400" />}
          label="Workouts"
          value={`${report.workoutsCompleted}/${report.workoutsTarget}`}
          sub={
            report.workoutsCompleted >= report.workoutsTarget
              ? "Target hit!"
              : "Consistency builds results"
          }
        />
        <StatCard
          icon={<Moon className="h-4 w-4 text-indigo-400" />}
          label="Avg Sleep"
          value={report.avgSleepHours !== null ? `${report.avgSleepHours}h` : "—"}
          sub={`${report.daysLoggedSleep} night(s) logged`}
        />
        <StatCard
          icon={<Utensils className="h-4 w-4 text-amber-400" />}
          label="Meal Adherence"
          value={report.mealsTracked > 0 ? `${report.mealAdherencePct}%` : "—"}
          sub={`${report.mealsCompleted}/${report.mealsTracked} meals logged`}
        />
      </div>

      {/* Secondary Body & Nutrition Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={<Flame className="h-4 w-4 text-orange-400" />}
          label="Avg Calories"
          value={report.avgCalories !== null ? `${report.avgCalories} kcal` : "—"}
          sub={report.avgProteinG !== null ? `${report.avgProteinG}g protein/day` : "No summaries yet"}
        />
        <StatCard
          icon={<Droplets className="h-4 w-4 text-cyan-400" />}
          label="Avg Water"
          value={report.avgWaterMl !== null ? `${(report.avgWaterMl / 1000).toFixed(1)} L` : "—"}
          sub={`${report.daysLoggedWater} day(s) logged`}
        />
        <StatCard
          icon={<Scale className="h-4 w-4 text-emerald-400" />}
          label="Weight Change"
          value={formatSigned(report.weightDeltaKg, "kg")}
          sub={
            report.weightEndKg !== null
              ? `Latest ${report.weightEndKg} kg`
              : "Log 2+ weigh-ins"
          }
        />
        <StatCard
          icon={<Scale className="h-4 w-4 text-teal-400" />}
          label="Waist Change"
          value={waistDeltaDisplay}
          sub={
            report.avgCompletionPct !== null
              ? `Avg score ${report.avgCompletionPct}%`
              : "Log 2+ waist entries"
          }
        />
      </div>

      {/* Highlights */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <Sparkles className="h-3.5 w-3.5" />
          Coach Highlights
        </div>
        <ul className="mt-3 space-y-2">
          {report.highlights.map((line, idx) => (
            <li
              key={idx}
              className="flex items-start gap-2.5 rounded-xl border border-[#1e3346]/70 bg-[#07111a]/60 px-3.5 py-2.5 text-sm text-slate-200"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Recent Email Digest History */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 print:hidden">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <MailCheck className="h-4 w-4 text-emerald-400" />
            Weekly Email Digest History
          </div>
          <Link href="/settings" className="text-xs font-medium text-emerald-400 hover:underline">
            Configure / Test Email
          </Link>
        </div>
        {!recentDigests || recentDigests.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            No weekly digests sent yet. You can send yourself a test digest from{" "}
            <Link href="/settings" className="text-emerald-300 underline">
              Settings
            </Link>
            .
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#1e3346]">
            {recentDigests.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between py-2.5 text-xs text-slate-300"
              >
                <span>
                  {d.week_start} → {d.week_end}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    d.status === "sent"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-rose-500/15 text-rose-300"
                  }`}
                >
                  {d.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-bold text-white">{value}</div>
      <div className="mt-1 text-[11px] text-slate-400">{sub}</div>
    </div>
  );
}
