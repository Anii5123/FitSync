"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Dumbbell,
  Flame,
  Footprints,
  Lock,
  Mail,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  postMilestoneToFeedAction,
  removeBuddyAction,
  respondBuddyRequestAction,
  searchBuddiesAction,
  sendBuddyRequestAction,
  sendFriendInviteEmailAction,
  toggleReactionAction,
  toggleSharingSettingAction,
  type BuddyActionResult,
  type SearchedBuddy,
} from "@/app/(app)/buddies/actions";
import {
  REACTION_TYPES,
  SHARING_OPTIONS,
  type ReactionType,
  type SharingDataType,
} from "@/modules/buddies/privacy";
import { formatLength, formatWeight, type UnitPreferences } from "@/lib/units";
import { cn } from "@/lib/utils";

export interface BuddySharedProgressDTO {
  connection_id: string;
  buddy_id: string;
  username: string | null;
  full_name: string;
  shared: {
    steps: boolean;
    workouts_done: boolean;
    workout_streak: boolean;
    weight: boolean;
    waist: boolean;
    calories: boolean;
  };
  metrics: {
    steps: number | null;
    steps_target: number | null;
    workouts_last_7d: number | null;
    active_days_14d: number | null;
    weight_kg: number | null;
    waist_cm: number | null;
    calories_today: number | null;
  };
  mySharing: Record<SharingDataType, boolean>;
}

export interface PendingBuddyDTO {
  connection_id: string;
  buddy_id: string;
  username: string | null;
  full_name: string;
  direction: "sent" | "received";
}

export interface FeedItemDTO {
  id: string;
  user_id: string;
  author_name: string;
  author_username: string | null;
  activity_type: string;
  summary: string;
  local_date: string;
  reactions: Record<string, { count: number; mine: boolean }>;
}

interface BuddiesClientProps {
  myUsername: string | null;
  units: UnitPreferences;
  buddies: BuddySharedProgressDTO[];
  pending: PendingBuddyDTO[];
  feed: FeedItemDTO[];
}

export function BuddiesClient({
  myUsername,
  units,
  buddies,
  pending,
  feed,
}: BuddiesClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"circle" | "feed" | "find">("circle");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Sharing modal
  const [editingBuddy, setEditingBuddy] = useState<BuddySharedProgressDTO | null>(null);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchedBuddy[]>([]);

  // Invite email state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteNote, setInviteNote] = useState("");

  // Quick milestone post
  const [winText, setWinText] = useState("");

  const receivedRequests = pending.filter((p) => p.direction === "received");
  const sentRequests = pending.filter((p) => p.direction === "sent");

  function notify(res: BuddyActionResult) {
    if (res.error) setToast({ type: "err", text: res.error });
    else if (res.success) setToast({ type: "ok", text: res.success });
    router.refresh();
  }

  function handleSearch() {
    startTransition(async () => {
      const res = await searchBuddiesAction(searchQuery);
      if (res.error) setToast({ type: "err", text: res.error });
      else setSearchResults(res.results);
    });
  }

  const inputClass =
    "w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-emerald-500";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Server-Enforced Privacy · Sensitive Stats Locked by Default
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Buddy Connect
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {myUsername ? (
              <>
                Your username: <strong className="text-emerald-300">@{myUsername}</strong> — share
                it with friends so they can find you.
              </>
            ) : (
              "Track consistency with friends while keeping body stats private unless you opt in."
            )}
          </p>
        </div>
        <Link
          href="/challenges"
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
        >
          Groups &amp; Challenges →
        </Link>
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

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["circle", `My Circle (${buddies.length})`],
            ["feed", `Activity Feed (${feed.length})`],
            [
              "find",
              receivedRequests.length > 0
                ? `Find & Requests (${receivedRequests.length})`
                : "Find & Invite",
            ],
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

      {/* TAB 1: MY CIRCLE */}
      {tab === "circle" && (
        <div className="space-y-4">
          {buddies.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1e3346] bg-[#0d1a26] p-8 text-center">
              <Users className="mx-auto h-8 w-8 text-emerald-400" />
              <h3 className="mt-3 text-base font-bold text-white">Your fitness circle is empty</h3>
              <p className="mt-1 text-xs text-slate-400">
                Search friends by username or send a FitSync invite email.
              </p>
              <button
                type="button"
                onClick={() => setTab("find")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
              >
                <UserPlus className="h-4 w-4" /> Find or Invite Friends
              </button>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {buddies.map((b) => (
                <div
                  key={b.connection_id}
                  className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500/30 to-cyan-500/30 text-sm font-extrabold text-emerald-200">
                        {(b.full_name || b.username || "F").slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {b.full_name || b.username || "Friend"}
                        </h3>
                        {b.username && (
                          <p className="text-[11px] text-slate-400">@{b.username}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingBuddy(b)}
                        className="rounded-lg border border-[#1e3346] bg-[#132433] px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:border-emerald-500/50"
                      >
                        Privacy
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        aria-label="Remove buddy"
                        onClick={() =>
                          startTransition(async () =>
                            notify(await removeBuddyAction(b.connection_id, b.buddy_id))
                          )
                        }
                        className="rounded-lg border border-[#1e3346] p-1.5 text-slate-500 hover:border-red-500/40 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Shared Metrics Grid */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-3">
                      <p className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Footprints className="h-3.5 w-3.5 text-emerald-400" /> Steps Today
                      </p>
                      {b.shared.steps && b.metrics.steps !== null ? (
                        <p className="mt-1 font-bold text-white">
                          {b.metrics.steps.toLocaleString()}
                          <span className="font-normal text-slate-500">
                            {" "}
                            / {(b.metrics.steps_target ?? 8000).toLocaleString()}
                          </span>
                        </p>
                      ) : (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Lock className="h-3 w-3" /> Private
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-3">
                      <p className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Dumbbell className="h-3.5 w-3.5 text-cyan-400" /> Workouts (7d)
                      </p>
                      {b.shared.workouts_done && b.metrics.workouts_last_7d !== null ? (
                        <p className="mt-1 font-bold text-white">
                          {b.metrics.workouts_last_7d} done
                        </p>
                      ) : (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Lock className="h-3 w-3" /> Private
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-3">
                      <p className="flex items-center gap-1 text-[11px] text-slate-400">
                        <Flame className="h-3.5 w-3.5 text-amber-400" /> Consistency (14d)
                      </p>
                      {b.shared.workout_streak && b.metrics.active_days_14d !== null ? (
                        <p className="mt-1 font-bold text-white">
                          {b.metrics.active_days_14d} active days
                        </p>
                      ) : (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Lock className="h-3 w-3" /> Private
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl border border-[#1e3346] bg-[#07111a]/70 p-3">
                      <p className="text-[11px] text-slate-400">Body &amp; Nutrition</p>
                      {b.shared.weight || b.shared.waist || b.shared.calories ? (
                        <div className="mt-1 space-y-0.5 font-semibold text-white">
                          {b.shared.weight && b.metrics.weight_kg !== null && (
                            <p>{formatWeight(Number(b.metrics.weight_kg), units.weight)}</p>
                          )}
                          {b.shared.waist && b.metrics.waist_cm !== null && (
                            <p>Waist: {formatLength(Number(b.metrics.waist_cm), units.circumference)}</p>
                          )}
                          {b.shared.calories && b.metrics.calories_today !== null && (
                            <p>{Math.round(Number(b.metrics.calories_today))} kcal today</p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Lock className="h-3 w-3" /> Private by default
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACTIVITY FEED */}
      {tab === "feed" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
            <p className="text-xs font-bold text-white">Share Today&apos;s Win</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Post a quick milestone (avoid sharing private numbers if you prefer).
            </p>
            <div className="mt-3 flex gap-2">
              <input
                value={winText}
                onChange={(e) => setWinText(e.target.value)}
                placeholder="e.g., Finished 25-min adapted workout & hit 8,500 steps!"
                className={inputClass}
              />
              <button
                type="button"
                disabled={isPending || winText.trim().length < 3}
                onClick={() =>
                  startTransition(async () => {
                    const res = await postMilestoneToFeedAction(winText);
                    notify(res);
                    if (res.success) setWinText("");
                  })
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" /> Post
              </button>
            </div>
          </div>

          {feed.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#1e3346] p-8 text-center text-xs text-slate-400">
              No activity updates yet — share your first milestone above!
            </div>
          ) : (
            <div className="space-y-3">
              {feed.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">
                      {item.author_name}{" "}
                      {item.author_username && (
                        <span className="font-normal text-slate-500">@{item.author_username}</span>
                      )}
                    </span>
                    <span className="text-[11px] text-slate-500">{item.local_date}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-200">{item.summary}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {REACTION_TYPES.map((r) => {
                      const info = item.reactions[r.value] ?? { count: 0, mine: false };
                      return (
                        <button
                          key={r.value}
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(
                                await toggleReactionAction(item.id, r.value as ReactionType)
                              )
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                            info.mine
                              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                              : "border-[#1e3346] bg-[#07111a] text-slate-400 hover:text-white"
                          )}
                        >
                          <span>{r.emoji}</span>
                          {info.count > 0 && <span>{info.count}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FIND & INVITE */}
      {tab === "find" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Username Search */}
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Search className="h-4 w-4 text-emerald-400" /> Search by Username
              </h2>
              <div className="mt-3 flex gap-2">
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  placeholder="Enter friend's username..."
                  className={inputClass}
                />
                <button
                  type="button"
                  disabled={isPending || searchQuery.trim().length < 2}
                  onClick={handleSearch}
                  className="shrink-0 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
                >
                  Search
                </button>
              </div>
              <div className="mt-3 space-y-2">
                {searchResults.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{u.full_name || u.username}</p>
                      <p className="text-[11px] text-slate-400">@{u.username}</p>
                    </div>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => notify(await sendBuddyRequestAction(u.id)))
                      }
                      className="rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950"
                    >
                      + Add Buddy
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Incoming / Sent Requests */}
            {(receivedRequests.length > 0 || sentRequests.length > 0) && (
              <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
                <h2 className="text-sm font-bold text-white">Pending Requests</h2>
                <div className="mt-3 space-y-2">
                  {receivedRequests.map((r) => (
                    <div
                      key={r.connection_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-white">{r.full_name || r.username}</p>
                        {r.username && <p className="text-[11px] text-slate-400">@{r.username}</p>}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(await respondBuddyRequestAction(r.connection_id, "accept"))
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                        >
                          <Check className="h-3 w-3" /> Accept
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            startTransition(async () =>
                              notify(await respondBuddyRequestAction(r.connection_id, "reject"))
                            )
                          }
                          className="rounded-lg border border-[#1e3346] px-2.5 py-1 text-[11px] text-slate-300"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                  {sentRequests.map((r) => (
                    <div
                      key={r.connection_id}
                      className="flex items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-3 py-2 text-xs"
                    >
                      <span className="text-slate-300">
                        Sent to <strong>{r.full_name || r.username}</strong>
                      </span>
                      <span className="text-[10px] font-bold uppercase text-amber-300">Pending</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Invite by Email (Gmail SMTP Adapter) */}
          <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Mail className="h-4 w-4 text-cyan-400" /> Invite a Friend by Email
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Sends a FitSync invite via your configured SMTP mailer.
            </p>
            <div className="mt-4 space-y-3">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="friend@gmail.com"
                className={inputClass}
              />
              <textarea
                rows={2}
                value={inviteNote}
                onChange={(e) => setInviteNote(e.target.value)}
                placeholder="Optional note: Let's hit 8k steps together this week!"
                className={inputClass}
              />
              <button
                type="button"
                disabled={isPending || !inviteEmail.includes("@")}
                onClick={() =>
                  startTransition(async () => {
                    const res = await sendFriendInviteEmailAction(inviteEmail, inviteNote);
                    notify(res);
                    if (res.success) {
                      setInviteEmail("");
                      setInviteNote("");
                    }
                  })
                }
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                Send Invite Email
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GRANULAR SHARING SETTINGS MODAL */}
      {editingBuddy && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-2xl border border-[#1e3346] bg-[#0d1a26] p-5 sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-[#1e3346] pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  What {editingBuddy.full_name || "this buddy"} can see
                </h3>
                <p className="text-[11px] text-slate-400">
                  Enforced server-side in PostgreSQL. Toggle anytime.
                </p>
              </div>
              <button type="button" onClick={() => setEditingBuddy(null)}>
                <X className="h-4 w-4 text-slate-400" />
              </button>
            </div>

            <div className="mt-3 max-h-[60vh] space-y-2 overflow-y-auto pr-1">
              {SHARING_OPTIONS.map((opt) => {
                const enabled = Boolean(editingBuddy.mySharing[opt.key]);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      const next = !enabled;
                      setEditingBuddy((prev) =>
                        prev
                          ? { ...prev, mySharing: { ...prev.mySharing, [opt.key]: next } }
                          : null
                      );
                      startTransition(async () =>
                        notify(
                          await toggleSharingSettingAction(editingBuddy.buddy_id, opt.key, next)
                        )
                      );
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-3.5 py-2.5 text-left"
                  >
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        {opt.label}
                        {opt.sensitive && (
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-300">
                            Sensitive
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">{opt.description}</p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase",
                        enabled
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-slate-700/40 text-slate-400"
                      )}
                    >
                      {enabled ? "Shared" : "Private"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
