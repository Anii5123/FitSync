"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, Check, Loader2, Sparkles, Trash2 } from "lucide-react";
import {
  logAiParsedItemsAction,
  parseMealTextAction,
  suggestFoodSwapsAction,
} from "@/app/(app)/ai/actions";
import type { FoodSwapSuggestion, ParsedMealItem } from "@/modules/ai/schemas";
import { MEAL_TYPES, type MealType } from "@/modules/nutrition/schemas";
import { cn } from "@/lib/utils";

export function AiMealParserPanel({
  selectedDate,
  initialRemaining,
  dailyLimit,
}: {
  selectedDate: string;
  initialRemaining: number;
  dailyLimit: number;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"parse" | "swap">("parse");
  const [remaining, setRemaining] = useState(initialRemaining);
  const [mealText, setMealText] = useState("");
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [parsedItems, setParsedItems] = useState<ParsedMealItem[]>([]);
  const [aiNote, setAiNote] = useState<string>("");
  const [swapInput, setSwapInput] = useState("");
  const [swaps, setSwaps] = useState<FoodSwapSuggestion[]>([]);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleParse() {
    setMsg(null);
    setParsedItems([]);
    startTransition(async () => {
      const res = await parseMealTextAction({ text: mealText, mealType, localDate: selectedDate });
      if (typeof res.remaining === "number") setRemaining(res.remaining);
      if (res.error) {
        setMsg({ type: "err", text: res.error });
        return;
      }
      setParsedItems(res.items ?? []);
      setAiNote(res.note ?? "");
    });
  }

  function handleConfirmLog() {
    startTransition(async () => {
      const res = await logAiParsedItemsAction({
        items: parsedItems,
        mealType,
        localDate: selectedDate,
      });
      if (res.error) {
        setMsg({ type: "err", text: res.error });
        return;
      }
      setMsg({ type: "ok", text: res.success ?? "Logged!" });
      setParsedItems([]);
      setMealText("");
      router.refresh();
    });
  }

  function handleSwap() {
    setMsg(null);
    setSwaps([]);
    startTransition(async () => {
      const res = await suggestFoodSwapsAction({ foodName: swapInput });
      if (typeof res.remaining === "number") setRemaining(res.remaining);
      if (res.error) {
        setMsg({ type: "err", text: res.error });
        return;
      }
      setSwaps(res.swaps ?? []);
    });
  }

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500";

  return (
    <section className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-[#0d1a26] to-[#081f1e] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-bold text-white">Gemini AI Assistant</h2>
          <span className="rounded-full border border-[#1e3346] bg-[#07111a] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
            {remaining}/{dailyLimit} left today
          </span>
        </div>

        <div className="flex gap-1 rounded-lg bg-[#07111a] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMode("parse")}
            className={cn(
              "rounded-md px-2.5 py-1 font-semibold",
              mode === "parse" ? "bg-emerald-500 text-slate-950" : "text-slate-400"
            )}
          >
            Quick Log Text
          </button>
          <button
            type="button"
            onClick={() => setMode("swap")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold",
              mode === "swap" ? "bg-cyan-400 text-slate-950" : "text-slate-400"
            )}
          >
            <ArrowLeftRight className="h-3 w-3" /> Smart Swap
          </button>
        </div>
      </div>

      {msg && (
        <p
          className={cn(
            "rounded-lg px-3 py-2 text-xs",
            msg.type === "ok"
              ? "bg-emerald-500/10 text-emerald-300"
              : "bg-red-500/10 text-red-300"
          )}
        >
          {msg.text}
        </p>
      )}

      {mode === "parse" ? (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
            <input
              value={mealText}
              onChange={(e) => setMealText(e.target.value)}
              placeholder='e.g., "2 chapati, 1 katori dal tadka, half katori curd"'
              className={inputClass}
            />
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value as MealType)}
              className={inputClass}
            >
              {MEAL_TYPES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={isPending || mealText.trim().length < 3}
              onClick={handleParse}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Parse
            </button>
          </div>

          {parsedItems.length > 0 && (
            <div className="space-y-2 rounded-xl border border-[#1e3346] bg-[#07111a]/80 p-3">
              <p className="text-[11px] font-semibold text-emerald-300">
                Review before logging {aiNote && `· ${aiNote}`}
              </p>
              {parsedItems.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{item.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {item.quantity} × {item.serving_name} ·{" "}
                      <span className="text-emerald-300">{Math.round(item.calories)} kcal</span> ·{" "}
                      <span className="text-cyan-300">{item.protein_g}g P</span> ·{" "}
                      <span className="text-slate-500">confidence: {item.confidence}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setParsedItems((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-slate-500 hover:text-red-400"
                    aria-label="Remove parsed item"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmLog}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                <Check className="h-3.5 w-3.5" /> Confirm &amp; Log to{" "}
                <span className="capitalize">{mealType}</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              value={swapInput}
              onChange={(e) => setSwapInput(e.target.value)}
              placeholder='Food to swap (e.g., "Paneer butter masala", "Samosa")'
              className={inputClass}
            />
            <button
              type="button"
              disabled={isPending || swapInput.trim().length < 2}
              onClick={handleSwap}
              className="shrink-0 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
            >
              {isPending ? "..." : "Suggest Swaps"}
            </button>
          </div>
          {swaps.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-3">
              {swaps.map((s) => (
                <div
                  key={s.name}
                  className="rounded-xl border border-[#1e3346] bg-[#07111a]/80 p-3 text-xs"
                >
                  <p className="font-bold text-white">{s.name}</p>
                  <p className="text-[11px] text-slate-400">{s.portion}</p>
                  <p className="mt-1 text-[11px] text-emerald-300">
                    ~{Math.round(s.approx_calories)} kcal · {s.approx_protein_g}g P
                  </p>
                  <p className="mt-1 text-[10px] text-slate-500">{s.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
