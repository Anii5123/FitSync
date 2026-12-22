"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Loader2,
  Ruler,
  User,
  Utensils,
} from "lucide-react";
import { completeOnboardingAction } from "@/app/(app)/onboarding/actions";
import { COMMON_TIMEZONES } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  ACTIVITY_OPTIONS,
  ALLERGY_OPTIONS,
  DIET_OPTIONS,
  EQUIPMENT_OPTIONS,
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  LOCATION_OPTIONS,
  type OnboardingInput,
} from "@/modules/fitness/schemas";

const STEPS = [
  { id: 1, title: "Basics", icon: User },
  { id: 2, title: "Body & Goal", icon: Ruler },
  { id: 3, title: "Equipment", icon: Dumbbell },
  { id: 4, title: "Nutrition", icon: Utensils },
  { id: 5, title: "Schedule", icon: Clock },
] as const;

interface OnboardingWizardProps {
  initialValues: OnboardingInput;
  isEditing: boolean;
}

export function OnboardingWizard({ initialValues, isEditing }: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<OnboardingInput>(initialValues);
  const [error, setError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function update<K extends keyof OnboardingInput>(key: K, value: OnboardingInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError(null);
    setSavedMessage(null);
  }

  function toggleArrayItem(key: "equipment" | "allergies", item: string) {
    setForm((prev) => {
      const current = prev[key];
      const exists = current.includes(item);
      const next = exists ? current.filter((v) => v !== item) : [...current, item];
      return { ...prev, [key]: next };
    });
  }

  function validateStep(): boolean {
    if (step === 1 && form.fullName.trim().length < 2) {
      setError("Please enter your full name to continue.");
      return false;
    }
    if (step === 2) {
      if (!form.heightValue || form.heightValue <= 0) {
        setError("Please enter a valid height.");
        return false;
      }
      if (!form.currentWeightValue || form.currentWeightValue <= 0) {
        setError("Please enter your current weight.");
        return false;
      }
      if (!form.targetWeightValue || form.targetWeightValue <= 0) {
        setError("Please enter your target weight.");
        return false;
      }
    }
    setError(null);
    return true;
  }

  function handleNext() {
    if (!validateStep()) return;
    setStep((s) => Math.min(5, s + 1));
  }

  function handleSubmit() {
    if (!validateStep()) return;
    startTransition(async () => {
      const result = await completeOnboardingAction(form);
      if (result.error) {
        setError(result.error);
        return;
      }
      if (isEditing) {
        setSavedMessage("Profile updated! Original fitness baselines remain preserved.");
        router.refresh();
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    });
  }

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition-colors focus:border-emerald-500";
  const labelClass = "mb-1.5 block text-xs font-medium text-slate-300";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          {isEditing ? "Fitness Profile & Preferences" : "Set up your FitSync baseline"}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          {isEditing
            ? "Update your preferences, gear, or schedule. Your original baseline snapshot stays safely preserved."
            : "Takes ~2 minutes. All measurements are stored cleanly in metric and displayed in your preferred units."}
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-5 gap-2">
        {STEPS.map(({ id, title, icon: Icon }) => {
          const active = step === id;
          const done = step > id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => id <= step && setStep(id)}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-2.5 text-center transition-colors",
                active
                  ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-300"
                  : done
                  ? "border-[#1e3346] bg-[#0d1a26] text-slate-200 hover:border-emerald-500/40"
                  : "border-[#1e3346]/60 bg-[#0d1a26]/50 text-slate-500"
              )}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#132433] text-xs font-bold">
                {done ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Icon className="h-3.5 w-3.5" />}
              </span>
              <span className="hidden text-[11px] font-semibold sm:block">{title}</span>
            </button>
          );
        })}
      </div>

      {/* Main Card */}
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 sm:p-7">
        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
            {error}
          </div>
        )}
        {savedMessage && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {savedMessage}
          </div>
        )}

        {/* STEP 1: BASICS */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass}>Full name</label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => update("fullName", e.target.value)}
                  placeholder="Your name"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Date of birth (optional)</label>
                <input
                  type="date"
                  value={form.dob ?? ""}
                  onChange={(e) => update("dob", e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>Gender (optional)</label>
                <select
                  value={form.gender ?? ""}
                  onChange={(e) => update("gender", e.target.value as OnboardingInput["gender"])}
                  className={inputClass}
                >
                  <option value="">Prefer not to say</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Timezone (used for daily streaks &amp; meal checks)</label>
                <select
                  value={form.timezone}
                  onChange={(e) => update("timezone", e.target.value)}
                  className={inputClass}
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-4">
              <p className="text-xs font-semibold text-slate-200">Preferred display units</p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Mix freely (e.g., kg + cm height + inches waist). Saved canonically in metric.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div>
                  <span className="mb-1 block text-[11px] text-slate-400">Weight</span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0d1a26] p-1">
                    {(["kg", "lb"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => update("weightUnit", u)}
                        className={cn(
                          "rounded-md py-1 text-xs font-semibold transition-colors",
                          form.weightUnit === u
                            ? "bg-emerald-500 text-slate-950"
                            : "text-slate-400 hover:text-white"
                        )}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] text-slate-400">Height</span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0d1a26] p-1">
                    {(["cm", "in"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => update("heightUnit", u)}
                        className={cn(
                          "rounded-md py-1 text-xs font-semibold transition-colors",
                          form.heightUnit === u
                            ? "bg-emerald-500 text-slate-950"
                            : "text-slate-400 hover:text-white"
                        )}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1 block text-[11px] text-slate-400">Waist / Body</span>
                  <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#0d1a26] p-1">
                    {(["in", "cm"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => update("circumferenceUnit", u)}
                        className={cn(
                          "rounded-md py-1 text-xs font-semibold transition-colors",
                          form.circumferenceUnit === u
                            ? "bg-emerald-500 text-slate-950"
                            : "text-slate-400 hover:text-white"
                        )}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: BODY STATS & GOALS */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className={labelClass}>Height ({form.heightUnit})</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.heightValue || ""}
                  onChange={(e) => update("heightValue", Number(e.target.value))}
                  placeholder={form.heightUnit === "cm" ? "158" : "62"}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Current weight ({form.weightUnit})</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.currentWeightValue || ""}
                  onChange={(e) => update("currentWeightValue", Number(e.target.value))}
                  placeholder={form.weightUnit === "kg" ? "69.5" : "153"}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Target weight ({form.weightUnit})</label>
                <input
                  type="number"
                  step="0.1"
                  value={form.targetWeightValue || ""}
                  onChange={(e) => update("targetWeightValue", Number(e.target.value))}
                  placeholder={form.weightUnit === "kg" ? "62" : "136"}
                  className={inputClass}
                />
              </div>
            </div>

            {!isEditing && (
              <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/60 p-4">
                <p className="text-xs font-semibold text-slate-200">
                  Starting measurements ({form.circumferenceUnit}) — optional
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {(
                    [
                      ["waistValue", "Waist"],
                      ["chestValue", "Chest"],
                      ["hipsValue", "Hips"],
                      ["bicepsValue", "Biceps"],
                      ["neckValue", "Neck"],
                    ] as const
                  ).map(([field, label]) => (
                    <div key={field}>
                      <label className="mb-1 block text-[11px] text-slate-400">{label}</label>
                      <input
                        type="number"
                        step="0.1"
                        value={form[field] ?? ""}
                        onChange={(e) =>
                          update(field, e.target.value === "" ? undefined : Number(e.target.value))
                        }
                        placeholder="—"
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className={labelClass}>Primary goal</label>
              <div className="grid gap-2 sm:grid-cols-2">
                {GOAL_OPTIONS.map((g) => (
                  <button
                    key={g.value}
                    type="button"
                    onClick={() => update("goalType", g.value)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      form.goalType === g.value
                        ? "border-emerald-500 bg-emerald-500/10"
                        : "border-[#1e3346] bg-[#07111a] hover:border-slate-500"
                    )}
                  >
                    <p className="text-sm font-semibold text-white">{g.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{g.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Fitness experience</label>
                <select
                  value={form.experience}
                  onChange={(e) =>
                    update("experience", e.target.value as OnboardingInput["experience"])
                  }
                  className={inputClass}
                >
                  {EXPERIENCE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label} — {o.desc}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Activity level</label>
                <select
                  value={form.activityLevel}
                  onChange={(e) =>
                    update("activityLevel", e.target.value as OnboardingInput["activityLevel"])
                  }
                  className={inputClass}
                >
                  {ACTIVITY_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label} — {o.desc}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Daily steps target</label>
                <input
                  type="number"
                  step="500"
                  min={1000}
                  max={50000}
                  value={form.dailyStepsTarget}
                  onChange={(e) => update("dailyStepsTarget", Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Workouts per week</label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={form.workoutsPerWeek}
                  onChange={(e) => update("workoutsPerWeek", Number(e.target.value))}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: EQUIPMENT & LOCATION */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <label className={labelClass}>Where do you mostly train?</label>
              <div className="grid grid-cols-3 gap-2">
                {LOCATION_OPTIONS.map((loc) => (
                  <button
                    key={loc.value}
                    type="button"
                    onClick={() => update("workoutLocation", loc.value)}
                    className={cn(
                      "rounded-xl border px-3 py-3 text-xs font-semibold transition-colors sm:text-sm",
                      form.workoutLocation === loc.value
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
                        : "border-[#1e3346] bg-[#07111a] text-slate-300 hover:border-slate-500"
                    )}
                  >
                    {loc.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelClass}>Available equipment (used for Gym ↔ Home swaps)</label>
              <div className="flex flex-wrap gap-2">
                {EQUIPMENT_OPTIONS.map((eq) => {
                  const selected = form.equipment.includes(eq.value);
                  return (
                    <button
                      key={eq.value}
                      type="button"
                      onClick={() => toggleArrayItem("equipment", eq.value)}
                      className={cn(
                        "rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                          : "border-[#1e3346] bg-[#07111a] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                      )}
                    >
                      {selected ? "✓ " : "+ "}
                      {eq.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: DIET & RESTRICTIONS */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <label className={labelClass}>Dietary preference</label>
              <div className="grid grid-cols-2 gap-2">
                {DIET_OPTIONS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => update("dietType", d.value)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      form.dietType === d.value
                        ? "border-emerald-500 bg-emerald-500/10 text-emerald-300"
                        : "border-[#1e3346] bg-[#07111a] text-slate-300 hover:border-slate-500"
                    )}
                  >
                    <p className="text-xs font-semibold text-white sm:text-sm">{d.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{d.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className={labelClass}>Food allergies / restrictions (optional)</label>
              <div className="flex flex-wrap gap-2">
                {ALLERGY_OPTIONS.map((a) => {
                  const selected = form.allergies.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => toggleArrayItem("allergies", a)}
                      className={cn(
                        "rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
                        selected
                          ? "border-amber-500 bg-amber-500/15 text-amber-300"
                          : "border-[#1e3346] bg-[#07111a] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                      )}
                    >
                      {selected ? "✓ " : "+ "}
                      {a}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className={labelClass}>Additional food notes (optional)</label>
              <textarea
                rows={2}
                value={form.dietNotes ?? ""}
                onChange={(e) => update("dietNotes", e.target.value)}
                placeholder="e.g., No spicy dinner, prefer home-cooked Marathi/North Indian meals"
                className={inputClass}
              />
            </div>
          </div>
        )}

        {/* STEP 5: SCHEDULE & BASELINE */}
        {step === 5 && (
          <div className="space-y-5">
            <p className="rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-3.5 py-2.5 text-xs text-slate-400">
              Treat these as your <strong className="text-slate-200">rough typical routine</strong>{" "}
              (optional). If work or travel time changes day to day, use the{" "}
              <strong className="text-emerald-300">Adaptive Coach</strong> to adjust any day in one
              tap.
            </p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <label className={labelClass}>Work start</label>
                <input
                  type="time"
                  value={form.workStart ?? "09:30"}
                  onChange={(e) => update("workStart", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Work end</label>
                <input
                  type="time"
                  value={form.workEnd ?? "18:30"}
                  onChange={(e) => update("workEnd", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Sleep time</label>
                <input
                  type="time"
                  value={form.sleepTime ?? "23:30"}
                  onChange={(e) => update("sleepTime", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Wake time</label>
                <input
                  type="time"
                  value={form.wakeTime ?? "07:00"}
                  onChange={(e) => update("wakeTime", e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            {!isEditing && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Baseline snapshot label</label>
                  <input
                    type="text"
                    value={form.baselineLabel}
                    onChange={(e) => update("baselineLabel", e.target.value)}
                    placeholder="Initial Baseline"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Baseline notes (optional)</label>
                  <input
                    type="text"
                    value={form.baselineNotes ?? ""}
                    onChange={(e) => update("baselineNotes", e.target.value)}
                    placeholder="Starting my 12-week transformation"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-xs text-slate-300">
              <p className="font-bold text-emerald-300">Summary</p>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                <p>
                  <span className="text-slate-500">Height:</span> {form.heightValue} {form.heightUnit}
                </p>
                <p>
                  <span className="text-slate-500">Weight:</span> {form.currentWeightValue} →{" "}
                  {form.targetWeightValue} {form.weightUnit}
                </p>
                <p>
                  <span className="text-slate-500">Goal:</span>{" "}
                  {GOAL_OPTIONS.find((g) => g.value === form.goalType)?.label}
                </p>
                <p>
                  <span className="text-slate-500">Targets:</span>{" "}
                  {form.dailyStepsTarget.toLocaleString()} steps · {form.workoutsPerWeek} workouts/wk
                </p>
                <p>
                  <span className="text-slate-500">Training:</span> {form.workoutLocation} (
                  {form.equipment.length} gear selected)
                </p>
                <p>
                  <span className="text-slate-500">Diet:</span>{" "}
                  {DIET_OPTIONS.find((d) => d.value === form.dietType)?.label}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Footer controls */}
        <div className="mt-7 flex items-center justify-between border-t border-[#1e3346] pt-5">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || isPending}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e3346] px-4 py-2 text-sm font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
            >
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save Preferences" : "Save Baseline & Go to Dashboard"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
