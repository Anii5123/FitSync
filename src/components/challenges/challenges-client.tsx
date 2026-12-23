"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Copy,
  Plus,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  createChallengeFromTemplateAction,
  createCustomStepsChallengeAction,
  createGroupAction,
  joinChallengeAction,
  joinGroupByCodeAction,
  leaveChallengeAction,
  leaveGroupAction,
  type ChallengeActionResult,
} from "@/app/(app)/challenges/actions";
import {
  CHALLENGE_TEMPLATES,
  type ChallengeUnit,
  type EarnedBadge,
} from "@/modules/challenges/templates";
import { cn } from "@/lib/utils";

export interface GroupDTO {
  id: string;
  name: string;
  description: string;
  invite_code: string;
  role: string;
}

export interface LeaderboardRowDTO {
  user_id: string;
  full_name: string;
  username: string | null;
  progress_value: number;
  target_value: number;
  completed: boolean;
}

export interface ChallengeDTO {
  id: string;
  group_id: string | null;
  group_name: string | null;
  title: string;
  description: string;
  target_value: number;
  unit: ChallengeUnit;
  start_date: string;
  end_date: string;
  joined: boolean;
  leaderboard: LeaderboardRowDTO[];
}

interface ChallengesClientProps {
  currentUserId: string;
  groups: GroupDTO[];
  challenges: ChallengeDTO[];
  badges: EarnedBadge[];
}

export function ChallengesClient({
  currentUserId,
  groups,
  challenges,
  badges,
}: ChallengesClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"active" | "create" | "groups">("active");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Group forms
  const [groupName, setGroupName] = useState("");
  const [groupDesc, setGroupDesc] = useState("");
  const [joinCode, setJoinCode] = useState("");

  // Challenge form
  const [targetGroupId, setTargetGroupId] = useState<string>("");
  const [customTitle, setCustomTitle] = useState("");
  const [customSteps, setCustomSteps] = useState(50000);
  const [customDays, setCustomDays] = useState(7);

  function notify(res: ChallengeActionResult) {
    if (res.error) setToast({ type: "err", text: res.error });
    else if (res.success) setToast({ type: "ok", text: res.success });
    router.refresh();
  }

  function copyCode(code: string) {
    navigator.clipboard?.writeText(code);
    setToast({ type: "ok", text: `Copied invite code ${code}!` });
  }

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500";

  return (
    <div className="space-y-6">
      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
          <Trophy className="h-3.5 w-3.5" /> Consistency Over Extremes · Healthy Leaderboards
        </span>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Groups &amp; Challenges
        </h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Build streaks with private friend circles. Leaderboards show only challenge progress —
          never weight, waist, or calories.
        </p>
      </div>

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

      {/* Milestone Badges Strip */}
      <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
        <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
          <Award className="h-3.5 w-3.5 text-emerald-400" /> Milestone Badges
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {badges.map((b) => (
            <div
              key={b.id}
              className={cn(
                "rounded-xl border p-3 text-center transition-opacity",
                b.earned
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-[#1e3346] bg-[#07111a]/60 opacity-45"
              )}
            >
              <span className="text-xl">{b.emoji}</span>
              <p className="mt-1 text-xs font-bold text-white">{b.title}</p>
              <p className="mt-0.5 text-[10px] leading-tight text-slate-400">{b.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["active", `Challenges (${challenges.length})`],
            ["create", "+ Start Challenge"],
            ["groups", `Private Groups (${groups.length})`],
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

      {/* TAB 1: ACTIVE CHALLENGES */}
      {tab === "active" && (
        <div className="space-y-4">
          {challenges.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1e3346] bg-[#0d1a26] p-8 text-center">
              <Trophy className="mx-auto h-8 w-8 text-amber-400" />
              <h3 className="mt-3 text-base font-bold text-white">No active challenges yet</h3>
              <p className="mt-1 text-xs text-slate-400">
                Launch a 7-day walking or 30-day training challenge in 1 tap.
              </p>
              <button
                type="button"
                onClick={() => setTab("create")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
              >
                <Plus className="h-4 w-4" /> Start Challenge
              </button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {challenges.map((ch) => {
                const mine = ch.leaderboard.find((l) => l.user_id === currentUserId);
                const myPct = mine
                  ? Math.min(100, Math.round((mine.progress_value / Math.max(1, ch.target_value)) * 100))
                  : 0;

                return (
                  <div
                    key={ch.id}
                    className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[#132433] px-2 py-0.5 text-[10px] font-bold uppercase text-cyan-300">
                            {ch.group_name ?? "Friends Circle"}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {ch.start_date} → {ch.end_date}
                          </span>
                        </div>
                        <h3 className="mt-2 text-base font-bold text-white">{ch.title}</h3>
                        <p className="mt-0.5 text-xs text-slate-400">{ch.description}</p>
                      </div>
                      {ch.joined ? (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(await leaveChallengeAction(ch.id))
                            )
                          }
                          className="shrink-0 rounded-lg border border-[#1e3346] px-2.5 py-1 text-[11px] text-slate-400 hover:text-red-400"
                        >
                          Leave
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(await joinChallengeAction(ch.id))
                            )
                          }
                          className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-bold text-slate-950"
                        >
                          Join
                        </button>
                      )}
                    </div>

                    {ch.joined && (
                      <div className="mt-3">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-400">Your progress</span>
                          <span className="font-bold text-emerald-300">
                            {(mine?.progress_value ?? 0).toLocaleString()} /{" "}
                            {ch.target_value.toLocaleString()} {ch.unit} ({myPct}%)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#07111a]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                            style={{ width: `${myPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Leaderboard */}
                    <div className="mt-4 space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Leaderboard
                      </p>
                      {ch.leaderboard.map((row, idx) => (
                        <div
                          key={row.user_id}
                          className={cn(
                            "flex items-center justify-between rounded-xl border px-3 py-2 text-xs",
                            row.user_id === currentUserId
                              ? "border-emerald-500/40 bg-emerald-500/5"
                              : "border-[#1e3346] bg-[#07111a]/60"
                          )}
                        >
                          <span className="flex items-center gap-2 text-white">
                            <span className="w-4 text-center font-bold text-amber-300">
                              {idx + 1}
                            </span>
                            <span className="font-semibold">{row.full_name}</span>
                            {row.completed && (
                              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                                Done
                              </span>
                            )}
                          </span>
                          <span className="font-bold text-slate-200">
                            {row.progress_value.toLocaleString()} {ch.unit}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CREATE CHALLENGE */}
      {tab === "create" && (
        <div className="space-y-5">
          {groups.length > 0 && (
            <div className="max-w-sm">
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Share with
              </label>
              <select
                value={targetGroupId}
                onChange={(e) => setTargetGroupId(e.target.value)}
                className={inputClass}
              >
                <option value="">My Buddy Circle (default)</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    Group: {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            {CHALLENGE_TEMPLATES.map((tpl) => (
              <div
                key={tpl.type}
                className="flex flex-col justify-between rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5"
              >
                <div>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300">
                    {tpl.durationDays} days
                  </span>
                  <h3 className="mt-2 text-sm font-bold text-white">{tpl.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{tpl.description}</p>
                </div>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await createChallengeFromTemplateAction(
                        tpl.type,
                        targetGroupId || null
                      );
                      notify(res);
                      if (res.success) setTab("active");
                    })
                  }
                  className="mt-4 w-full rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Start Challenge
                </button>
              </div>
            ))}
          </div>

          <div className="max-w-lg rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
            <h3 className="text-sm font-bold text-white">Custom Walking Challenge</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <input
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Weekend 25K Walk"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] text-slate-400">Target Steps</label>
                <input
                  type="number"
                  step="5000"
                  min={5000}
                  value={customSteps}
                  onChange={(e) => setCustomSteps(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Days</label>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={customDays}
                  onChange={(e) => setCustomDays(Number(e.target.value))}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-3">
                <button
                  type="button"
                  disabled={isPending || customTitle.trim().length < 3}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await createCustomStepsChallengeAction({
                        title: customTitle,
                        targetSteps: customSteps,
                        durationDays: customDays,
                        groupId: targetGroupId || null,
                      });
                      notify(res);
                      if (res.success) {
                        setCustomTitle("");
                        setTab("active");
                      }
                    })
                  }
                  className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                >
                  Create Custom Challenge
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRIVATE GROUPS */}
      {tab === "groups" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Users className="h-4 w-4 text-emerald-400" /> Create Private Group
              </h2>
              <div className="mt-3 space-y-3">
                <input
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g., Pune Morning Walkers"
                  className={inputClass}
                />
                <input
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Short description (optional)"
                  className={inputClass}
                />
                <button
                  type="button"
                  disabled={isPending || groupName.trim().length < 2}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await createGroupAction(groupName, groupDesc);
                      notify(res);
                      if (res.success) {
                        setGroupName("");
                        setGroupDesc("");
                      }
                    })
                  }
                  className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-slate-950"
                >
                  Create Group
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
              <h2 className="text-sm font-bold text-white">Join Group with Invite Code</h2>
              <div className="mt-3 flex gap-2">
                <input
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="8-CHAR CODE"
                  className={cn(inputClass, "uppercase tracking-widest")}
                />
                <button
                  type="button"
                  disabled={isPending || joinCode.trim().length < 4}
                  onClick={() =>
                    startTransition(async () => {
                      const res = await joinGroupByCodeAction(joinCode);
                      notify(res);
                      if (res.success) setJoinCode("");
                    })
                  }
                  className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
                >
                  Join
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {groups.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#1e3346] p-8 text-center text-xs text-slate-400">
                Create a private group or paste a friend&apos;s invite code.
              </div>
            ) : (
              groups.map((g) => (
                <div
                  key={g.id}
                  className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">{g.name}</h3>
                      {g.description && (
                        <p className="mt-0.5 text-xs text-slate-400">{g.description}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => notify(await leaveGroupAction(g.id)))
                      }
                      className="text-[11px] text-slate-500 hover:text-red-400"
                    >
                      Leave
                    </button>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs">
                    <span className="text-slate-400">
                      Code: <strong className="tracking-widest text-emerald-300">{g.invite_code}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyCode(g.invite_code)}
                      className="inline-flex items-center gap-1 font-semibold text-cyan-300"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
