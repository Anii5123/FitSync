import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { FitSyncLogo } from "@/components/ui/logo";
import { JoinClient } from "@/components/org/join-client";
import type { UserRole } from "@/modules/tenant/rbac";

export const dynamic = "force-dynamic";

export default async function JoinInvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const cleanCode = code.trim().toUpperCase();

  const supabase = await createClient();
  const [user, { data: previewRaw }] = await Promise.all([
    getCurrentUser(),
    supabase.rpc("get_invite_preview", { code_text: cleanCode }),
  ]);

  const preview = previewRaw as {
    valid?: boolean;
    reason?: string;
    org_name?: string;
    invited_role?: UserRole;
  } | null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#07111a] px-4 py-12">
      <div className="mb-8">
        <FitSyncLogo />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-7">
        {preview?.valid && preview.org_name ? (
          <JoinClient
            code={cleanCode}
            orgName={preview.org_name}
            invitedRole={preview.invited_role ?? "USER"}
            isSignedIn={Boolean(user)}
          />
        ) : (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-white">Invite Unavailable</h1>
            <p className="text-xs text-slate-400">
              {preview?.reason ?? "This invite link is invalid, expired, or deactivated."}
            </p>
            <Link
              href={user ? "/org" : "/login"}
              className="inline-block rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              {user ? "Go to Organization Page" : "Go to Login"}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
