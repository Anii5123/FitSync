"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookmarkPlus,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Plus,
  Search,
  SkipForward,
  Target,
  Trash2,
  X,
} from "lucide-react";
import {
  addPlannedMealItemAction,
  copyYesterdayMealAction,
  createCustomFoodAction,
  deleteMealLogItemAction,
  deletePlannedMealItemAction,
  deleteSavedComboAction,
  logFoodItemAction,
  logPlannedMealAction,
  logSavedComboAction,
  markMealStatusAction,
  saveCurrentMealAsComboAction,
  saveNutritionTargetAction,
  type NutritionActionResult,
} from "@/app/(app)/nutrition/actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";
import { calculateMacros, getPreviousLocalDate, sumMacros } from "@/modules/nutrition/calc";
import { FOOD_CATEGORIES, MEAL_TYPES, type MealStatus, type MealType } from "@/modules/nutrition/schemas";

export interface FoodServingDTO {
  id: string;
  serving_name: string;
  grams: number;
  is_default: boolean;
}

export interface FoodItemDTO {
  id: string;
  name: string;
  category: string;
  diet_type: string;
  calories_per_100g: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  owner_id: string | null;
  servings: FoodServingDTO[];
}

export interface MealLogItemDTO {
  id: string;
  food_name_snapshot: string;
  serving_name_snapshot: string;
  quantity: number;
  grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface MealLogDTO {
  id: string;
  meal_type: MealType;
  status: MealStatus;
  items: MealLogItemDTO[];
}

export interface PlanItemDTO {
  id: string;
  meal_type: MealType;
  scheduled_time: string;
  quantity: number;
  food_name: string;
  serving_name: string;
  calories: number;
  protein_g: number;
}

export interface SavedComboDTO {
  id: string;
  name: string;
  meal_type: MealType;
  total_calories: number;
  total_protein_g: number;
}

export interface NutritionTargetsDTO {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

interface NutritionClientProps {
  selectedDate: string;
  today: string;
  targets: NutritionTargetsDTO;
  hasSavedTarget: boolean;
  foods: FoodItemDTO[];
  mealLogs: MealLogDTO[];
  planItems: PlanItemDTO[];
  savedCombos: SavedComboDTO[];
  userDietType: string;
}

const emptyActionState: NutritionActionResult = {};

const STATUS_BADGE: Record<MealStatus, string> = {
  planned: "border-slate-600 bg-slate-700/30 text-slate-300",
  completed: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  skipped: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  delayed: "border-cyan-500/40 bg-cyan-500/15 text-cyan-300",
  adjusted: "border-purple-500/40 bg-purple-500/15 text-purple-300",
};

export function NutritionClient({
  selectedDate,
  today,
  targets,
  hasSavedTarget,
  foods,
  mealLogs,
  planItems,
  savedCombos,
  userDietType,
}: NutritionClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"log" | "plan" | "combos" | "custom">("log");
  const [pickerMeal, setPickerMeal] = useState<MealType | null>(null);
  const [pickerMode, setPickerMode] = useState<"log" | "plan">("log");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [dietFilter, setDietFilter] = useState<string>("all");
  const [selectedFood, setSelectedFood] = useState<FoodItemDTO | null>(null);
  const [selectedServingId, setSelectedServingId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(1);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [showTargetEditor, setShowTargetEditor] = useState(false);
  const [targetForm, setTargetForm] = useState(targets);
  const [comboPromptMeal, setComboPromptMeal] = useState<MealType | null>(null);
  const [comboName, setComboName] = useState("");
  const [isPending, startTransition] = useTransition();
  const [customState, customAction] = useActionState(createCustomFoodAction, emptyActionState);

  const allLoggedItems = useMemo(
    () => mealLogs.flatMap((m) => m.items),
    [mealLogs]
  );
  const totals = useMemo(() => sumMacros(allLoggedItems), [allLoggedItems]);

  function notify(res: NutritionActionResult) {
    if (res.error) setToast({ type: "err", text: res.error });
    else if (res.success) setToast({ type: "ok", text: res.success });
    router.refresh();
  }

  function shiftDate(delta: number) {
    const next = getPreviousLocalDate(selectedDate, delta);
    router.push(`/nutrition?date=${next}`);
  }

  function openFoodPicker(meal: MealType, mode: "log" | "plan") {
    setPickerMeal(meal);
    setPickerMode(mode);
    setSelectedFood(null);
    setSearch("");
    setQuantity(1);
  }

  function selectFood(food: FoodItemDTO) {
    setSelectedFood(food);
    const defaultServing = food.servings.find((s) => s.is_default) ?? food.servings[0];
    setSelectedServingId(defaultServing?.id ?? "");
    setQuantity(1);
  }

  const filteredFoods = useMemo(() => {
    const q = search.trim().toLowerCase();
    return foods.filter((f) => {
      if (category !== "all" && f.category !== category) return false;
      if (dietFilter === "veg" && f.diet_type !== "vegetarian") return false;
      if (dietFilter === "egg" && f.diet_type === "non_vegetarian") return false;
      if (q && !f.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [foods, search, category, dietFilter]);

  const previewMacros = useMemo(() => {
    if (!selectedFood) return null;
    const serv = selectedFood.servings.find((s) => s.id === selectedServingId);
    return calculateMacros(selectedFood, serv ? Number(serv.grams) : 100, quantity || 1);
  }, [selectedFood, selectedServingId, quantity]);

  function submitPickedFood() {
    if (!selectedFood || !pickerMeal) return;
    startTransition(async () => {
      if (pickerMode === "log") {
        const res = await logFoodItemAction({
          localDate: selectedDate,
          mealType: pickerMeal,
          foodId: selectedFood.id,
          servingId: selectedServingId || null,
          quantity,
        });
        notify(res);
      } else {
        const slot = MEAL_TYPES.find((m) => m.value === pickerMeal);
        const res = await addPlannedMealItemAction({
          mealType: pickerMeal,
          scheduledTime: slot?.defaultTime ?? "08:30",
          foodId: selectedFood.id,
          servingId: selectedServingId || null,
          quantity,
        });
        notify(res);
      }
      setPickerMeal(null);
      setSelectedFood(null);
    });
  }

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500";

  const macroBars = [
    { label: "Calories", value: totals.calories, target: targets.calories, unit: "kcal", color: "bg-emerald-500" },
    { label: "Protein", value: totals.protein_g, target: targets.protein_g, unit: "g", color: "bg-cyan-400" },
    { label: "Carbs", value: totals.carbs_g, target: targets.carbs_g, unit: "g", color: "bg-amber-400" },
    { label: "Fat", value: totals.fat_g, target: targets.fat_g, unit: "g", color: "bg-purple-400" },
  ];

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Nutrition &amp; Meals
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {foods.length} foods ready · {userDietType.replace("_", "-")} preference
            {!hasSavedTarget && " · showing estimated starter targets"}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#1e3346] bg-[#0d1a26] p-1">
          <button
            type="button"
            onClick={() => shiftDate(-1)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#132433] hover:text-white"
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-white">
            <CalendarDays className="h-3.5 w-3.5 text-emerald-400" />
            {selectedDate === today ? `Today · ${selectedDate}` : selectedDate}
          </span>
          <button
            type="button"
            onClick={() => shiftDate(1)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-[#132433] hover:text-white"
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium",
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

      {/* Macro Summary Card */}
      <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold text-white">
            <Target className="h-4 w-4 text-emerald-400" /> Daily Targets
          </h2>
          <button
            type="button"
            onClick={() => setShowTargetEditor((v) => !v)}
            className="rounded-lg border border-[#1e3346] bg-[#132433] px-3 py-1 text-xs font-semibold text-emerald-300 hover:border-emerald-500/50"
          >
            {showTargetEditor ? "Close" : "Edit Targets"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {macroBars.map((m) => {
            const pct = Math.min(100, Math.round((m.value / Math.max(1, m.target)) * 100));
            return (
              <div key={m.label}>
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-400">{m.label}</span>
                  <span className="font-bold text-white">
                    {m.value}
                    <span className="font-normal text-slate-500">
                      /{m.target} {m.unit}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#07111a]">
                  <div className={cn("h-full rounded-full transition-all", m.color)} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {showTargetEditor && (
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-4 md:grid-cols-5">
            {(
              [
                ["calories", "Calories (kcal)"],
                ["protein_g", "Protein (g)"],
                ["carbs_g", "Carbs (g)"],
                ["fat_g", "Fat (g)"],
              ] as const
            ).map(([k, lbl]) => (
              <div key={k}>
                <label className="mb-1 block text-[11px] text-slate-400">{lbl}</label>
                <input
                  type="number"
                  value={targetForm[k]}
                  onChange={(e) => setTargetForm((p) => ({ ...p, [k]: Number(e.target.value) }))}
                  className={inputClass}
                />
              </div>
            ))}
            <div className="flex items-end">
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await saveNutritionTargetAction(targetForm);
                    notify(res);
                    if (res.success) setShowTargetEditor(false);
                  })
                }
                className="w-full rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Save (from today)
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["log", "Daily Log"],
            ["plan", "Meal Plan"],
            ["combos", `Saved Combos (${savedCombos.length})`],
            ["custom", "+ Custom Food"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              "rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors",
              tab === key
                ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                : "border-[#1e3346] bg-[#0d1a26] text-slate-400 hover:text-white"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB: DAILY LOG */}
      {tab === "log" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {MEAL_TYPES.map((slot) => {
            const log = mealLogs.find((m) => m.meal_type === slot.value);
            const items = log?.items ?? [];
            const slotTotals = sumMacros(items);
            const plannedCount = planItems.filter((p) => p.meal_type === slot.value).length;

            return (
              <div
                key={slot.value}
                className="flex flex-col rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-white">{slot.label}</h3>
                      {log && (
                        <span
                          className={cn(
                            "rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase",
                            STATUS_BADGE[log.status]
                          )}
                        >
                          {log.status}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {slotTotals.calories} kcal · {slotTotals.protein_g}g protein ·{" "}
                      <span className="text-slate-500">{slot.defaultTime}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openFoodPicker(slot.value, "log")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>

                {/* 1-tap Fast Actions */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {plannedCount > 0 && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () =>
                          notify(await logPlannedMealAction(selectedDate, slot.value))
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <Check className="h-3 w-3" /> Ate planned ({plannedCount})
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () =>
                        notify(await copyYesterdayMealAction(selectedDate, slot.value))
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#132433] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
                  >
                    <Copy className="h-3 w-3" /> Copy yesterday
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () =>
                        notify(
                          await markMealStatusAction({
                            localDate: selectedDate,
                            mealType: slot.value,
                            status: "skipped",
                          })
                        )
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-[11px] font-medium text-amber-300 hover:border-amber-500/40"
                  >
                    <SkipForward className="h-3 w-3" /> Skipped
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () =>
                        notify(
                          await markMealStatusAction({
                            localDate: selectedDate,
                            mealType: slot.value,
                            status: "delayed",
                          })
                        )
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/40"
                  >
                    <Clock className="h-3 w-3" /> Delayed
                  </button>
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setComboPromptMeal(slot.value);
                        setComboName("");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
                    >
                      <BookmarkPlus className="h-3 w-3" /> Save combo
                    </button>
                  )}
                </div>

                {/* Inline combo name input */}
                {comboPromptMeal === slot.value && (
                  <div className="mt-2.5 flex gap-2">
                    <input
                      value={comboName}
                      onChange={(e) => setComboName(e.target.value)}
                      placeholder="e.g., Office Dal Roti Lunch"
                      className={inputClass}
                    />
                    <button
                      type="button"
                      disabled={isPending || comboName.trim().length < 2}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await saveCurrentMealAsComboAction({
                            name: comboName,
                            mealType: slot.value,
                            localDate: selectedDate,
                          });
                          notify(res);
                          if (res.success) setComboPromptMeal(null);
                        })
                      }
                      className="shrink-0 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950"
                    >
                      Save
                    </button>
                  </div>
                )}

                {/* Logged Items */}
                <div className="mt-3 space-y-1.5">
                  {items.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#1e3346] px-3 py-3 text-center text-xs text-slate-500">
                      Nothing logged for {slot.label.toLowerCase()} yet.
                    </p>
                  ) : (
                    items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-white">
                            {item.food_name_snapshot}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {item.quantity} × {item.serving_name_snapshot} ({item.grams}g) ·{" "}
                            <span className="text-emerald-300">{item.calories} kcal</span> ·{" "}
                            <span className="text-cyan-300">{item.protein_g}g P</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () =>
                              notify(await deleteMealLogItemAction(item.id))
                            )
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-400"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: MEAL PLAN EDITOR */}
      {tab === "plan" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {MEAL_TYPES.map((slot) => {
            const items = planItems.filter((p) => p.meal_type === slot.value);
            return (
              <div
                key={slot.value}
                className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">{slot.label} Plan</h3>
                    <p className="text-[11px] text-slate-500">Default time {slot.defaultTime}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openFoodPicker(slot.value, "plan")}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add to plan
                  </button>
                </div>

                <div className="mt-3 space-y-1.5">
                  {items.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Add foods here so you can tap &quot;Ate planned&quot; in 1 second.
                    </p>
                  ) : (
                    items.map((pi) => (
                      <div
                        key={pi.id}
                        className="flex items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-white">{pi.food_name}</p>
                          <p className="text-[11px] text-slate-400">
                            {pi.quantity} × {pi.serving_name} · {pi.calories} kcal · {pi.protein_g}g P
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () =>
                              notify(await deletePlannedMealItemAction(pi.id))
                            )
                          }
                          className="rounded-lg p-1.5 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: SAVED COMBOS */}
      {tab === "combos" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {savedCombos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1e3346] p-8 text-center text-xs text-slate-400 sm:col-span-2 lg:col-span-3">
              Log a meal under Daily Log and tap <strong>Save combo</strong> to reuse it in 1 tap.
            </div>
          ) : (
            savedCombos.map((c) => (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
              >
                <div>
                  <span className="rounded bg-[#132433] px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                    {c.meal_type}
                  </span>
                  <h3 className="mt-2 text-sm font-bold text-white">{c.name}</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    {c.total_calories} kcal · {c.total_protein_g}g protein
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () =>
                        notify(await logSavedComboAction(c.id, selectedDate, c.meal_type))
                      )
                    }
                    className="flex-1 rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    1-Tap Log
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => notify(await deleteSavedComboAction(c.id)))
                    }
                    className="rounded-xl border border-[#1e3346] px-3 text-slate-400 hover:border-red-500/40 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: CUSTOM FOOD CREATOR */}
      {tab === "custom" && (
        <div className="max-w-xl rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-6">
          <h2 className="text-base font-bold text-white">Add Custom Food</h2>
          <p className="mt-1 text-xs text-slate-400">
            Enter macros per serving — FitSync converts it automatically for flexible quantities.
          </p>
          {customState.error && (
            <p className="mt-3 text-xs text-red-400">{customState.error}</p>
          )}
          {customState.success && (
            <p className="mt-3 text-xs text-emerald-400">{customState.success}</p>
          )}
          <form action={customAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-400">Food name</label>
              <input name="name" required placeholder="Mom's Special Thalipeeth" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Category</label>
              <select name="category" defaultValue="breakfast" className={inputClass}>
                {FOOD_CATEGORIES.filter((c) => c !== "all").map((c) => (
                  <option key={c} value={c}>
                    {c.replace("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Diet type</label>
              <select name="diet_type" defaultValue="vegetarian" className={inputClass}>
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_vegetarian">Non-Vegetarian</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Serving label</label>
              <input name="serving_name" required placeholder="piece / katori / scoop" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Serving weight (g)</label>
              <input name="serving_grams" type="number" step="0.1" required placeholder="80" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Calories / serving</label>
              <input name="calories_per_serving" type="number" step="0.1" required placeholder="210" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Protein (g)</label>
              <input name="protein_per_serving" type="number" step="0.1" required placeholder="8" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Carbs (g)</label>
              <input name="carbs_per_serving" type="number" step="0.1" required placeholder="30" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-slate-400">Fat (g)</label>
              <input name="fat_per_serving" type="number" step="0.1" required placeholder="6" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <SubmitButton pendingText="Saving food...">Save Custom Food</SubmitButton>
            </div>
          </form>
        </div>
      )}

      {/* FOOD PICKER MODAL */}
      {pickerMeal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-2xl border border-[#1e3346] bg-[#0d1a26] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#1e3346] px-5 py-3.5">
              <h3 className="text-sm font-bold text-white">
                {pickerMode === "log" ? "Add food to" : "Add to plan:"}{" "}
                <span className="capitalize text-emerald-400">{pickerMeal}</span>
              </h3>
              <button
                type="button"
                onClick={() => setPickerMeal(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {!selectedFood ? (
              <div className="flex flex-1 flex-col overflow-hidden p-4">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    autoFocus
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search roti, dal, poha, paneer, egg, chicken..."
                    className={cn(inputClass, "pl-9")}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-xs text-slate-200"
                  >
                    {FOOD_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c === "all" ? "All categories" : c.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                  <select
                    value={dietFilter}
                    onChange={(e) => setDietFilter(e.target.value)}
                    className="rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-xs text-slate-200"
                  >
                    <option value="all">All diets</option>
                    <option value="veg">Veg only</option>
                    <option value="egg">Veg + Egg</option>
                  </select>
                </div>

                <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1">
                  {filteredFoods.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-500">
                      No matches. Switch to <strong>+ Custom Food</strong> to add it!
                    </p>
                  ) : (
                    filteredFoods.slice(0, 60).map((f) => {
                      const defServ = f.servings.find((s) => s.is_default) ?? f.servings[0];
                      const preview = calculateMacros(f, defServ ? Number(defServ.grams) : 100, 1);
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => selectFood(f)}
                          className="flex w-full items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3.5 py-2.5 text-left transition-colors hover:border-emerald-500/50"
                        >
                          <div>
                            <p className="text-sm font-semibold text-white">{f.name}</p>
                            <p className="text-[11px] text-slate-400">
                              1 {defServ?.serving_name ?? "100 g"} ({defServ?.grams ?? 100}g) ·{" "}
                              {preview.calories} kcal · {preview.protein_g}g P
                            </p>
                          </div>
                          <span className="text-xs font-bold text-emerald-400">Select →</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4 p-5">
                <div>
                  <button
                    type="button"
                    onClick={() => setSelectedFood(null)}
                    className="text-xs font-medium text-emerald-400 hover:underline"
                  >
                    ← Back to search
                  </button>
                  <h4 className="mt-2 text-lg font-bold text-white">{selectedFood.name}</h4>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">Serving unit</label>
                    <select
                      value={selectedServingId}
                      onChange={(e) => setSelectedServingId(e.target.value)}
                      className={inputClass}
                    >
                      {selectedFood.servings.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.serving_name} ({s.grams}g)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">Quantity</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.25"
                      max="25"
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      className={inputClass}
                    />
                  </div>
                </div>

                {previewMacros && (
                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-[#1e3346] bg-[#07111a] p-3 text-center text-xs">
                    <div>
                      <p className="font-extrabold text-emerald-400">{previewMacros.calories}</p>
                      <p className="text-[10px] text-slate-500">kcal</p>
                    </div>
                    <div>
                      <p className="font-extrabold text-cyan-400">{previewMacros.protein_g}g</p>
                      <p className="text-[10px] text-slate-500">Protein</p>
                    </div>
                    <div>
                      <p className="font-extrabold text-amber-400">{previewMacros.carbs_g}g</p>
                      <p className="text-[10px] text-slate-500">Carbs</p>
                    </div>
                    <div>
                      <p className="font-extrabold text-purple-400">{previewMacros.fat_g}g</p>
                      <p className="text-[10px] text-slate-500">Fat</p>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isPending}
                  onClick={submitPickedFood}
                  className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                >
                  {pickerMode === "log" ? "Add to Meal Log" : "Save to Meal Plan"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
