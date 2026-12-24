"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  Copy,
  Link2,
  LogOut,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  acceptOrgInviteAction,
  changeMemberRoleAction,
  createOrgAction,
  createOrgInviteAction,
  removeMemberAction,
  revokeOrgInviteAction,
  type OrgActionResult,
} from "@/app/(app)/org/actions";
import {
  canManageOrg,
  canViewOrgRoster,
  ROLE_LABELS,
  type UserRole,
} from "@/modules/tenant/rbac";
import { OrgBillingPanel, type PaymentOrderDTO } from "@/components/org/org-billing-panel";

export interface OrgSummary {
  id: string;
  name: string;
  slug: string;
  status: string;
}

export interface OrgMemberDTO {
  user_id: string;
  full_name: string;
  username: string | null;
  role: UserRole;
  onboarding_done: boolean;
  created_at: string;
}

export interface OrgInviteDTO {
  id: string;
  code: string;
  invited_role: "USER" | "COACH" | "GYM_ADMIN";
  max_uses: number;
  uses_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

export interface OrgSubscriptionDTO {
  plan_tier: "free" | "starter" | "pro" | "enterprise";
  seat_limit: number;
  status: "trialing" | "active" | "past_due" | "canceled";
  current_period_end: string | null;
}

export function OrgClient({
  currentUserId,
  currentRole,
  org,
  members,
  invites,
  subscription = null,
  razorpayReady = false,
  payments = [],
  appUrl,
}: {
  currentUserId: string;
  currentRole: UserRole;
  org: OrgSummary | null;
  members: OrgMemberDTO[];
  invites: OrgInviteDTO[];
  subscription?: OrgSubscriptionDTO | null;
  razorpayReady?: boolean;
  payments?: PaymentOrderDTO[];
  appUrl: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Create org form
  const [orgName, setOrgName] = useState("");
  const [orgSlug, setOrgSlug] = useState("");

  // Join by code form
  const [joinCode, setJoinCode] = useState("");

  // New invite form
  const [invitedRole, setInvitedRole] = useState<"USER" | "COACH" | "GYM_ADMIN">("USER");
  const [maxUses, setMaxUses] = useState(25);
  const [expiresDays, setExpiresDays] = useState(30);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isAdmin = canManageOrg(currentRole);
  const isStaff = canViewOrgRoster(currentRole);
  const baseUrl = appUrl.replace(/\/$/, "");

  function notify(res: OrgActionResult) {
    if (res.error) setNotice({ type: "err", text: res.error });
    else if (res.success) setNotice({ type: "ok", text: res.success });
    router.refresh();
  }

  function handleCopyLink(id: string, code: string) {
    const link = `${baseUrl}/join/${code}`;
    void navigator.clipboard?.writeText(link);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  if (!org) {
    return (
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Building2 className="h-3.5 w-3.5" />
            MVP 3 · Multi-Tenancy
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">Gym / Studio Organization</h1>
          <p className="mt-1 text-xs text-slate-400">
            Currently on a personal FitSync account. Create a gym workspace for clients or join one
            using an invite code.
          </p>
        </div>

        {notice && (
          <div
            className={`rounded-xl px-4 py-2.5 text-xs ${
              notice.type === "ok"
                ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
            }`}
          >
            {notice.text}
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {/* Create Gym */}
          <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Plus className="h-4 w-4 text-emerald-400" />
              Create a Gym / Studio Workspace
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Become a <span className="text-emerald-300">Gym Admin</span> with isolated tenant data,
              staff roles, and shareable invite links.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Organization Name</label>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="e.g., Iron Pulse Fitness"
                  className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  URL Slug <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  type="text"
                  value={orgSlug}
                  onChange={(e) => setOrgSlug(e.target.value)}
                  placeholder="iron-pulse-fitness"
                  className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={isPending || orgName.trim().length < 2}
                onClick={() =>
                  startTransition(async () =>
                    notify(await createOrgAction({ name: orgName, slug: orgSlug }))
                  )
                }
                className="w-full rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
              >
                {isPending ? "Creating..." : "Create Gym Workspace"}
              </button>
            </div>
          </section>

          {/* Join by Invite Code */}
          <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <UserPlus className="h-4 w-4 text-sky-400" />
              Join with Invite Code
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Got an invite link or 8-character code from your gym or trainer? Enter it here. Your
              personal weight, measurements &amp; photos stay private.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Invite Code</label>
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="AB12CD34"
                  className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 font-mono text-sm uppercase tracking-widest text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={isPending || joinCode.trim().length < 4}
                onClick={() =>
                  startTransition(async () => notify(await acceptOrgInviteAction(joinCode)))
                }
                className="w-full rounded-xl border border-sky-500/40 bg-sky-500/15 py-2.5 text-xs font-bold text-sky-300 transition-colors hover:bg-sky-500/25 disabled:opacity-50"
              >
                {isPending ? "Joining..." : "Join Organization"}
              </button>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#1e3346] bg-gradient-to-br from-[#0d1a26] to-[#0a2322] p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <Shield className="h-3 w-3" /> {ROLE_LABELS[currentRole]}
            </span>
            <span className="rounded-full border border-[#1e3346] bg-[#07111a] px-2.5 py-0.5 font-mono text-[11px] text-slate-400">
              {org.slug}
            </span>
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold text-white">{org.name}</h1>
          <p className="mt-1 text-xs text-slate-400">
            Strictly tenant-isolated workspace — members and data are invisible to other gyms.
          </p>
        </div>

        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => notify(await removeMemberAction(currentUserId)))
          }
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-rose-500/40 hover:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Leave Org
        </button>
      </div>

      {notice && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs ${
            notice.type === "ok"
              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Subscription Plan & Seat Usage (GYM_ADMIN / PLATFORM_ADMIN) */}
      {isAdmin && (() => {
        const tier = subscription?.plan_tier ?? "free";
        const seatLimit = subscription?.seat_limit ?? 5;
        const subStatus = subscription?.status ?? "trialing";
        const seatPct = Math.min(100, Math.round((members.length / Math.max(1, seatLimit)) * 100));
        return (
          <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Subscription Plan
                </p>
                <p className="mt-0.5 text-lg font-extrabold capitalize text-white">
                  {tier}{" "}
                  <span className="ml-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                    {subStatus}
                  </span>
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-bold text-white">
                  {members.length} / {seatLimit} seats
                </p>
                <p className="text-[11px] text-slate-400">Active members</p>
              </div>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#07111a]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
                style={{ width: `${seatPct}%` }}
              />
            </div>
            <OrgBillingPanel
              razorpayReady={razorpayReady}
              currentTier={tier}
              payments={payments}
            />
          </section>
        );
      })()}

      {/* Invite Link Manager (GYM_ADMIN / PLATFORM_ADMIN only) */}
      {isAdmin && (
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Link2 className="h-3.5 w-3.5" />
            Invite Links
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Generate shareable links (<code className="text-slate-200">/join/CODE</code>) for new
            clients or trainers.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-4">
            <select
              value={invitedRole}
              onChange={(e) =>
                setInvitedRole(e.target.value as "USER" | "COACH" | "GYM_ADMIN")
              }
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="USER">Role: Member</option>
              <option value="COACH">Role: Coach / Trainer</option>
              <option value="GYM_ADMIN">Role: Gym Admin</option>
            </select>
            <input
              type="number"
              min={1}
              max={1000}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              placeholder="Max uses"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="number"
              min={0}
              max={365}
              value={expiresDays}
              onChange={(e) => setExpiresDays(Number(e.target.value))}
              placeholder="Expires (days)"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                startTransition(async () =>
                  notify(await createOrgInviteAction({ invitedRole, maxUses, expiresDays }))
                )
              }
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Create Link
            </button>
          </div>

          {invites.length > 0 && (
            <div className="mt-4 divide-y divide-[#1e3346]">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-lg bg-[#07111a] px-2.5 py-1 font-mono font-bold text-emerald-300">
                      {inv.code}
                    </span>
                    <span className="rounded-full bg-[#132433] px-2 py-0.5 text-[10px] font-semibold text-slate-200">
                      {ROLE_LABELS[inv.invited_role]}
                    </span>
                    <span className="text-slate-400">
                      {inv.uses_count}/{inv.max_uses} used
                    </span>
                    {!inv.is_active && (
                      <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                        Revoked
                      </span>
                    )}
                  </div>
                  {inv.is_active && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(inv.id, inv.code)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-emerald-500/40"
                      >
                        {copiedId === inv.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" /> Copy Link
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => notify(await revokeOrgInviteAction(inv.id)))
                        }
                        className="rounded-lg border border-[#1e3346] p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                        title="Revoke invite"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Member Roster (COACH / GYM_ADMIN / PLATFORM_ADMIN) */}
      {isStaff ? (
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Users className="h-4 w-4 text-emerald-400" />
            Organization Roster ({members.length})
          </div>
          <div className="mt-3 divide-y divide-[#1e3346]">
            {members.map((m) => (
              <div
                key={m.user_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">
                    {m.full_name || m.username || "Member"}{" "}
                    {m.user_id === currentUserId && (
                      <span className="text-[10px] font-normal text-emerald-400">(you)</span>
                    )}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {m.username ? `@${m.username}` : "No username"} ·{" "}
                    {m.onboarding_done ? "Baseline ready" : "Onboarding pending"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {isAdmin && m.user_id !== currentUserId && m.role !== "PLATFORM_ADMIN" ? (
                    <>
                      <select
                        value={m.role}
                        disabled={isPending}
                        onChange={(e) =>
                          startTransition(async () =>
                            notify(
                              await changeMemberRoleAction(
                                m.user_id,
                                e.target.value as "USER" | "COACH" | "GYM_ADMIN"
                              )
                            )
                          )
                        }
                        className="rounded-lg border border-[#1e3346] bg-[#07111a] px-2.5 py-1 text-[11px] text-white"
                      >
                        <option value="USER">Member</option>
                        <option value="COACH">Coach</option>
                        <option value="GYM_ADMIN">Gym Admin</option>
                      </select>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => notify(await removeMemberAction(m.user_id)))
                        }
                        className="rounded-lg border border-[#1e3346] p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                        title="Remove from organization"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <span className="rounded-full bg-[#132433] px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      {ROLE_LABELS[m.role]}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 text-xs text-slate-400">
          You are a <strong className="text-white">Member</strong> of {org.name}. Your personal
          weight, body measurements, meal logs, and progress photos remain private.
        </div>
      )}
    </div>
  );
}
