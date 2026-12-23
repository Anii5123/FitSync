"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Droplets, Footprints, Moon, RotateCcw, X } from "lucide-react";
import {
  addWaterAction,
  logSleepAction,
  logStepsAction,
  resetTodayWaterAction,
  type HabitActionResult,
} from "@/app/(app)/dashboard/actions";
import { cn } from "@/lib/utils";

interface QuickHabitsBarProps {
  currentSteps: number;
  currentWaterMl: number;
  currentSleepHours: number;
  stepsSource?: "manual" | "google_health";
}

export function QuickHabitsBar({
  currentSteps,
  currentWaterMl,
  currentSleepHours,
  stepsSource = "manual",
}: QuickHabitsBarProps) {
  const router = useRouter();
  const [stepsInput, setStepsInput] = useState(currentSteps > 0 ? String(currentSteps) : "");
  const [sleepInput, setSleepInput] = useState(
    currentSleepHours > 0 ? String(currentSleepHours) : "7"
  );
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function notify(res: HabitActionResult) {
    if (res.error) setToast({ type: "err", text: res.error });
    else if (res.success) setToast({ type: "ok", text: res.success });
    router.refresh();
  }

  return (
    <section className="space-y-2.5">
      {toast && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-medium",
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

      <div className="grid gap-3 md:grid-cols-3">
        {/* Manual Steps */}
        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Footprints className="h-3.5 w-3.5 text-emerald-400" /> Log Steps (Manual)
          </p>
          <div className="mt-2.5 flex gap-2">
            <input
              type="number"
              min={0}
              max={150000}
              step={500}
              placeholder="e.g., 8200"
              value={stepsInput}
              onChange={(e) => setStepsInput(e.target.value)}
              className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-1.5 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={isPending || !stepsInput}
              onClick={() =>
                startTransition(async () => notify(await logStepsAction(Number(stepsInput))))
              }
              className="shrink-0 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              Save
            </button>
          </div>
          <p className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
            <span>
              Source:{" "}
              <span className={stepsSource === "google_health" ? "text-emerald-400" : "text-slate-300"}>
                {stepsSource === "google_health" ? "Google Health" : "manual"}
              </span>
            </span>
            <Link href="/settings" className="text-emerald-400/90 hover:underline">
              Sync settings →
            </Link>
          </p>
        </div>

        {/* Hydration */}
        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Droplets className="h-3.5 w-3.5 text-cyan-400" /> Hydration ({currentWaterMl} ml)
            </p>
            {currentWaterMl > 0 && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => startTransition(async () => notify(await resetTodayWaterAction()))}
                className="text-[10px] text-slate-500 hover:text-slate-300"
                title="Reset today's water"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            )}
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {[250, 500, 750].map((ml) => (
              <button
                key={ml}
                type="button"
                disabled={isPending}
                onClick={() => startTransition(async () => notify(await addWaterAction(ml)))}
                className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 py-1.5 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20"
              >
                +{ml}ml
              </button>
            ))}
          </div>
        </div>

        {/* Sleep */}
        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Moon className="h-3.5 w-3.5 text-purple-400" /> Last Night&apos;s Sleep (hrs)
          </p>
          <div className="mt-2.5 flex gap-2">
            <input
              type="number"
              min={0.5}
              max={20}
              step={0.5}
              value={sleepInput}
              onChange={(e) => setSleepInput(e.target.value)}
              className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-1.5 text-sm text-white outline-none focus:border-purple-400"
            />
            <button
              type="button"
              disabled={isPending || !sleepInput}
              onClick={() =>
                startTransition(async () => notify(await logSleepAction(Number(sleepInput))))
              }
              className="shrink-0 rounded-xl bg-purple-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-purple-400 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
