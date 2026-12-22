"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, CalendarCheck, Home, TrainFront } from "lucide-react";
import { setDayModeAction } from "@/app/(app)/dashboard/actions";
import { DAY_MODES, getDayModeConfig, type DayMode } from "@/modules/habits/day-mode";
import { cn } from "@/lib/utils";

const MODE_ICONS: Record<DayMode, typeof CalendarCheck> = {
  normal: CalendarCheck,
  travel: TrainFront,
  busy: Briefcase,
  wfh: Home,
};

export function DayModeSelector({ initialMode }: { initialMode: DayMode }) {
  const router = useRouter();
  const [mode, setMode] = useState<DayMode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeConfig = getDayModeConfig(mode);

  function selectMode(next: DayMode) {
    setMode(next);
    setError(null);
    startTransition(async () => {
      const res = await setDayModeAction(next);
      if (res.error) {
        setError(res.error);
        setMode(mode);
        return;
      }
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Today&apos;s Mode
          </p>
          <p className="text-[11px] text-slate-500">
            Work or travel timing different today? Tap one chip to adapt.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
          {DAY_MODES.map((m) => {
            const Icon = MODE_ICONS[m.value];
            const selected = mode === m.value;
            return (
              <button
                key={m.value}
                type="button"
                disabled={isPending}
                onClick={() => selectMode(m.value)}
                className={cn(
                  "inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                  selected
                    ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
                    : "border-[#1e3346] bg-[#07111a] text-slate-400 hover:border-slate-500 hover:text-white"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {m.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3.5 py-2.5 text-xs">
        <div className="space-y-1 text-slate-300">
          <p>
            <strong className="text-white">{activeConfig.label}:</strong> {activeConfig.tip}
          </p>
          {activeConfig.portableSnacks && (
            <p className="text-[11px] text-emerald-300">
              Carry ideas: {activeConfig.portableSnacks.join(" · ")}
            </p>
          )}
        </div>
        {activeConfig.ctaHref && activeConfig.ctaLabel && (
          <Link
            href={activeConfig.ctaHref}
            className="shrink-0 font-semibold text-emerald-400 hover:text-emerald-300"
          >
            {activeConfig.ctaLabel}
          </Link>
        )}
      </div>
    </section>
  );
}
