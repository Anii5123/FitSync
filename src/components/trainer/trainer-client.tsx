"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  ClipboardList,
  Dumbbell,
  Footprints,
  Inbox,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  assignClientToCoachAction,
  pushTemplateToClientAction,
  respondToCoachAssignmentAction,
  unassignClientAction,
  updateClientCoachConsentAction,
  type TrainerActionResult,
} from "@/app/(app)/trainer/actions";
import {
  classifyClientRisk,
  RISK_BADGE_META,
  WORKOUT_TEMPLATE_PRESETS,
} from "@/modules/trainer/insights";
import { cn } from "@/lib/utils";

export interface CoachClientMetricDTO {
  assignment_id: string;
  client_id: string;
  full_name: string;
  username: string | null;
  status: string;
  share_weight: boolean;
  share_meals: boolean;
  avg_completion_7d: number;
  workouts_7d: number;
  workouts_target: number;
  avg_steps_7d: number;
  streak_breaks_7d: number;
  missed_workouts: boolean;
  plateau_flag: boolean;
  latest_weight_kg: number | null;
  avg_calories_7d: number | null;
}

export interface OrgMemberOption {
  user_id: string;
  full_name: string;
  username: string | null;
}

export interface MyCoachLinkDTO {
  id: string;
  coach_id: string;
  share_weight: boolean;
  share_meals: boolean;
  status: string;
}

export interface ClientAssignmentDTO {
  id: string;
  plan_type: "workout_template" | "nutrition_target" | "coach_note";
  title: string;
  payload_json: Record<string, unknown>;
  status: "pending" | "accepted" | "dismissed";
  created_at: string;
}

export function TrainerClient({
  isStaff,
  hasOrg,
  clients,
  unassignedMembers,
  myCoachLinks,
  inbox,
}: {
  isStaff: boolean;
  hasOrg: boolean;
  clients: CoachClientMetricDTO[];
  unassignedMembers: OrgMemberOption[];
  myCoachLinks: MyCoachLinkDTO[];
  inbox: ClientAssignmentDTO[];
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string>(
    unassignedMembers[0]?.user_id ?? ""
  );
  const [pushTarget, setPushTarget] = useState<CoachClientMetricDTO | null>(null);
  const [planType, setPlanType] = useState<"workout_template" | "nutrition_target" | "coach_note">(
    "workout_template"
  );
  const [title, setTitle] = useState<string>(WORKOUT_TEMPLATE_PRESETS[0].title);
  const [templateKey, setTemplateKey] = useState<
    "home_full_body_3" | "home_dumbbells_4" | "gym_upper_lower_4"
  >("home_full_body_3");
  const [note, setNote] = useState("");
  const [calories, setCalories] = useState(1800);
  const [proteinG, setProteinG] = useState(110);
  const [carbsG, setCarbsG] = useState(180);
  const [fatG, setFatG] = useState(60);
  const [isPending, startTransition] = useTransition();

  function notify(res: TrainerActionResult) {
    if (res.error) setNotice({ type: "err", text: res.error });
    else if (res.success) setNotice({ type: "ok", text: res.success });
    router.refresh();
  }

  if (!hasOrg) {
    return (
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-8 text-center">
        <ClipboardList className="mx-auto h-8 w-8 text-emerald-400" />
        <h1 className="mt-3 text-xl font-bold text-white">Coach / Trainer Workspace</h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
          Create or join a gym workspace first to assign clients, track adherence, and push
          workout or nutrition templates.
        </p>
        <Link
          href="/org"
          className="mt-5 inline-flex rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
        >
          Open Gym / Org Setup →
        </Link>
      </div>
    );
  }

  const riskCounts = clients.reduce(
    (acc, c) => {
      const r = classifyClientRisk({
        avgCompletion7d: c.avg_completion_7d,
        missedWorkouts: c.missed_workouts,
        plateauFlag: c.plateau_flag,
      });
      acc[r] += 1;
      if (c.plateau_flag) acc.plateaus += 1;
      return acc;
    },
    { on_track: 0, needs_nudge: 0, at_risk: 0, plateaus: 0 }
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <ClipboardList className="h-3.5 w-3.5" />
            {isStaff ? "Coach / Trainer Workspace" : "My Coach & Privacy"}
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">
            {isStaff ? "Client Roster & Adherence" : "Coach Connection & Plan Inbox"}
          </h1>
          <p className="text-xs text-slate-400">
            Consent-first: weight &amp; calorie logs are never visible unless the client opts in.
          </p>
        </div>
      </div>

      {notice && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs",
            notice.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          )}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* STAFF VIEW: Roster, Risk Summary, Template Pusher */}
      {isStaff && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <SummaryCard label="Active Clients" value={String(clients.length)} />
            <SummaryCard label="Needs Nudge" value={String(riskCounts.needs_nudge)} accent="amber" />
            <SummaryCard label="At Risk" value={String(riskCounts.at_risk)} accent="rose" />
            <SummaryCard label="Plateau Flags" value={String(riskCounts.plateaus)} accent="sky" />
          </div>

          {/* Assign client from same org */}
          {unassignedMembers.length > 0 && (
            <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
              <UserPlus className="h-4 w-4 text-emerald-400" />
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                className="min-w-[200px] flex-1 rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white"
              >
                {unassignedMembers.map((m) => (
                  <option key={m.user_id} value={m.user_id}>
                    {m.full_name || m.username || "Member"}
                    {m.username ? ` (@${m.username})` : ""}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isPending || !selectedClientId}
                onClick={() =>
                  startTransition(async () =>
                    notify(await assignClientToCoachAction(selectedClientId))
                  )
                }
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                Assign Client
              </button>
            </section>
          )}

          {clients.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1e3346] bg-[#0d1a26] p-8 text-center text-xs text-slate-400">
              No clients assigned yet. Invite members via{" "}
              <Link href="/org" className="text-emerald-300 underline">
                Gym / Org
              </Link>{" "}
              and assign them above.
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {clients.map((c) => {
                const risk = classifyClientRisk({
                  avgCompletion7d: c.avg_completion_7d,
                  missedWorkouts: c.missed_workouts,
                  plateauFlag: c.plateau_flag,
                });
                const badge = RISK_BADGE_META[risk];

                return (
                  <div
                    key={c.assignment_id}
                    className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{c.full_name}</p>
                        <p className="text-[11px] text-slate-400">
                          {c.username ? `@${c.username}` : "Member"} · 7d adherence:{" "}
                          <span className="font-semibold text-white">{c.avg_completion_7d}%</span>
                        </p>
                      </div>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase",
                          badge.className
                        )}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-2.5">
                        <Dumbbell className="mx-auto h-3.5 w-3.5 text-emerald-400" />
                        <p className="mt-1 text-xs font-bold text-white">
                          {c.workouts_7d}/{c.workouts_target}
                        </p>
                        <p className="text-[10px] text-slate-500">Workouts</p>
                      </div>
                      <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-2.5">
                        <Footprints className="mx-auto h-3.5 w-3.5 text-cyan-400" />
                        <p className="mt-1 text-xs font-bold text-white">
                          {c.avg_steps_7d.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[10px] text-slate-500">Avg Steps</p>
                      </div>
                      <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-2.5">
                        <AlertTriangle className="mx-auto h-3.5 w-3.5 text-amber-400" />
                        <p className="mt-1 text-xs font-bold text-white">{c.streak_breaks_7d}d</p>
                        <p className="text-[10px] text-slate-500">Missed Days</p>
                      </div>
                    </div>

                    {/* Flags + Consented Metrics */}
                    <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                      {c.missed_workouts && (
                        <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-amber-300">
                          Missed workouts
                        </span>
                      )}
                      {c.plateau_flag && (
                        <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-sky-300">
                          14d weight plateau
                        </span>
                      )}
                      <span className="rounded-full bg-[#132433] px-2 py-0.5 text-slate-300">
                        Weight:{" "}
                        {c.share_weight && c.latest_weight_kg !== null
                          ? `${c.latest_weight_kg} kg`
                          : "Private"}
                      </span>
                      <span className="rounded-full bg-[#132433] px-2 py-0.5 text-slate-300">
                        Calories:{" "}
                        {c.share_meals && c.avg_calories_7d !== null
                          ? `${c.avg_calories_7d} kcal`
                          : "Private"}
                      </span>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPushTarget(c);
                          setPlanType("workout_template");
                          setTitle(WORKOUT_TEMPLATE_PRESETS[0].title);
                          setTemplateKey(WORKOUT_TEMPLATE_PRESETS[0].key);
                          setNote("");
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <Send className="h-3.5 w-3.5" /> Push Plan / Note
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () =>
                            notify(await unassignClientAction(c.assignment_id))
                          )
                        }
                        className="rounded-xl border border-[#1e3346] p-2 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                        title="Remove client"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* CLIENT PRIVACY TOGGLES (if assigned to a coach) */}
      {myCoachLinks.length > 0 && (
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            Coach Data Consent
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Control what your assigned trainer can see. Sensitive stats stay private unless toggled
            on here.
          </p>
          <div className="mt-3 space-y-3">
            {myCoachLinks.map((link) => (
              <div
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-4 py-3 text-xs"
              >
                <span className="font-semibold text-white">Active Coach Assignment</span>
                <div className="flex flex-wrap items-center gap-4">
                  <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={link.share_weight}
                      disabled={isPending}
                      onChange={(e) =>
                        startTransition(async () =>
                          notify(
                            await updateClientCoachConsentAction({
                              assignmentId: link.id,
                              shareWeight: e.target.checked,
                              shareMeals: link.share_meals,
                            })
                          )
                        )
                      }
                      className="h-4 w-4 accent-emerald-500"
                    />
                    Share weight
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={link.share_meals}
                      disabled={isPending}
                      onChange={(e) =>
                        startTransition(async () =>
                          notify(
                            await updateClientCoachConsentAction({
                              assignmentId: link.id,
                              shareWeight: link.share_weight,
                              shareMeals: e.target.checked,
                            })
                          )
                        )
                      }
                      className="h-4 w-4 accent-emerald-500"
                    />
                    Share avg calories
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CLIENT PLAN INBOX */}
      <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <Inbox className="h-3.5 w-3.5" />
          Assigned Plans &amp; Coach Notes ({inbox.length})
        </div>
        {inbox.length === 0 ? (
          <p className="mt-2 text-xs text-slate-400">
            No coach assignments yet. When your trainer pushes a workout split or nutrition target,
            you can review and accept or dismiss it here.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {inbox.map((item) => {
              const p = item.payload_json as {
                note?: string;
                calories?: number;
                protein_g?: number;
              };
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{item.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {item.plan_type.replace("_", " ")}
                      {item.plan_type === "nutrition_target" && p.calories
                        ? ` · ${p.calories} kcal / ${p.protein_g}g protein`
                        : ""}
                      {p.note ? ` · "${p.note}"` : ""}
                    </p>
                  </div>
                  {item.status === "pending" ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () =>
                            notify(await respondToCoachAssignmentAction(item.id, "accepted"))
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <Check className="h-3.5 w-3.5" /> Accept
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () =>
                            notify(await respondToCoachAssignmentAction(item.id, "dismissed"))
                          )
                        }
                        className="rounded-lg border border-[#1e3346] px-3 py-1.5 text-slate-300 hover:border-slate-500"
                      >
                        Dismiss
                      </button>
                    </div>
                  ) : (
                    <span className="rounded-full bg-[#132433] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                      {item.status}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* PUSH MODAL */}
      {pushTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Push to {pushTarget.full_name}</h2>
              <button type="button" onClick={() => setPushTarget(null)}>
                <X className="h-4 w-4 text-slate-400 hover:text-white" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <select
                value={planType}
                onChange={(e) => {
                  const next = e.target.value as
                    | "workout_template"
                    | "nutrition_target"
                    | "coach_note";
                  setPlanType(next);
                  setTitle(
                    next === "workout_template"
                      ? WORKOUT_TEMPLATE_PRESETS[0].title
                      : next === "nutrition_target"
                        ? "Updated Daily Nutrition Target"
                        : "Weekly Check-in Note"
                  );
                }}
                className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
              >
                <option value="workout_template">Workout Plan Template</option>
                <option value="nutrition_target">Dated Nutrition Target</option>
                <option value="coach_note">Coach Check-in Note</option>
              </select>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Assignment title"
                className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
              />

              {planType === "workout_template" && (
                <select
                  value={templateKey}
                  onChange={(e) => {
                    const key = e.target.value as
                      | "home_full_body_3"
                      | "home_dumbbells_4"
                      | "gym_upper_lower_4";
                    setTemplateKey(key);
                    const found = WORKOUT_TEMPLATE_PRESETS.find((t) => t.key === key);
                    if (found) setTitle(found.title);
                  }}
                  className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
                >
                  {WORKOUT_TEMPLATE_PRESETS.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.title}
                    </option>
                  ))}
                </select>
              )}

              {planType === "nutrition_target" && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    value={calories}
                    onChange={(e) => setCalories(Number(e.target.value))}
                    placeholder="Calories"
                    className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
                  />
                  <input
                    type="number"
                    value={proteinG}
                    onChange={(e) => setProteinG(Number(e.target.value))}
                    placeholder="Protein (g)"
                    className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
                  />
                  <input
                    type="number"
                    value={carbsG}
                    onChange={(e) => setCarbsG(Number(e.target.value))}
                    placeholder="Carbs (g)"
                    className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
                  />
                  <input
                    type="number"
                    value={fatG}
                    onChange={(e) => setFatG(Number(e.target.value))}
                    placeholder="Fat (g)"
                    className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
                  />
                </div>
              )}

              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional message to client..."
                className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
              />

              <button
                type="button"
                disabled={isPending || title.trim().length < 2}
                onClick={() =>
                  startTransition(async () => {
                    const res = await pushTemplateToClientAction({
                      clientId: pushTarget.client_id,
                      planType,
                      title,
                      note,
                      templateKey,
                      calories,
                      protein_g: proteinG,
                      carbs_g: carbsG,
                      fat_g: fatG,
                    });
                    notify(res);
                    if (!res.error) setPushTarget(null);
                  })
                }
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {isPending ? "Sending..." : "Send for Client Approval"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: "amber" | "rose" | "sky";
}) {
  const color =
    accent === "amber"
      ? "text-amber-300"
      : accent === "rose"
        ? "text-rose-300"
        : accent === "sky"
          ? "text-sky-300"
          : "text-white";
  return (
    <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className={cn("mt-1.5 text-2xl font-extrabold", color)}>{value}</p>
    </div>
  );
}
