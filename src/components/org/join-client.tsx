"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, CheckCircle2, ShieldAlert } from "lucide-react";
import { acceptOrgInviteAction } from "@/app/(app)/org/actions";
import { ROLE_LABELS, type UserRole } from "@/modules/tenant/rbac";

export function JoinClient({
  code,
  orgName,
  invitedRole,
  isSignedIn,
}: {
  code: string;
  orgName: string;
  invitedRole: UserRole;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleJoin() {
    setStatus(null);
    startTransition(async () => {
      const res = await acceptOrgInviteAction(code);
      if (res.error) setStatus({ type: "err", text: res.error });
      else {
        setStatus({ type: "ok", text: res.success ?? "Joined!" });
        setTimeout(() => router.push("/org"), 900);
      }
    });
  }

  return (
    <div className="space-y-5 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30">
        <Building2 className="h-7 w-7" />
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
          You&apos;re invited to join
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-white">{orgName}</h1>
        <p className="mt-1.5 text-xs text-slate-400">
          Assigned role:{" "}
          <span className="font-semibold text-slate-200">{ROLE_LABELS[invitedRole]}</span> · Your
          weight, waist, calories &amp; photos stay strictly private.
        </p>
      </div>

      {status && (
        <div
          className={`flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-xs ${
            status.type === "ok"
              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
          }`}
        >
          {status.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {isSignedIn ? (
        <button
          type="button"
          disabled={isPending || status?.type === "ok"}
          onClick={handleJoin}
          className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
        >
          {isPending ? "Joining..." : `Join ${orgName}`}
        </button>
      ) : (
        <div className="space-y-2.5">
          <Link
            href={`/login?next=${encodeURIComponent(`/join/${code}`)}`}
            className="block w-full rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-400"
          >
            Sign in to Join
          </Link>
          <Link
            href="/register"
            className="block w-full rounded-xl border border-[#1e3346] bg-[#07111a] py-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
          >
            New to FitSync? Create Free Account
          </Link>
        </div>
      )}
    </div>
  );
}
