import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { canManageOrg, type UserRole } from "@/modules/tenant/rbac";
import type { AccentKey } from "@/modules/tenant/branding";
import {
  AdminClient,
  type AdaptiveRuleDTO,
  type AuditLogDTO,
} from "@/components/admin/admin-client";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role as UserRole | undefined) ?? "USER";
  const isPlatformAdmin = role === "PLATFORM_ADMIN";

  if (!canManageOrg(role)) {
    return (
      <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-amber-400" />
        <h1 className="mt-3 text-xl font-bold text-white">Admin Access Required</h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
          This console is for Gym Admins and Platform Admins. Create a gym workspace on{" "}
          <Link href="/org" className="text-emerald-300 underline">
            Gym / Org
          </Link>{" "}
          to customize white-label branding and audit logs.
        </p>
      </div>
    );
  }

  const orgId = profile?.organization_id as string | null;

  const [orgRes, rulesRes, logsRes, foodsCount, exCount, orgsCount] = await Promise.all([
    orgId
      ? supabase
          .from("organizations")
          .select("id, name, logo_url, theme_json")
          .eq("id", orgId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      .from("adaptive_rule_settings")
      .select("rule_code, label, description, enabled")
      .order("rule_code"),
    supabase
      .from("audit_logs")
      .select("id, action, target_type, target_id, metadata_json, created_at")
      .order("created_at", { ascending: false })
      .limit(40),
    supabase.from("food_items").select("id", { count: "exact", head: true }).is("owner_id", null),
    supabase.from("exercises").select("id", { count: "exact", head: true }).is("owner_id", null),
    supabase.from("organizations").select("id", { count: "exact", head: true }),
  ]);

  const rawOrg = orgRes.data as {
    id: string;
    name: string;
    logo_url: string | null;
    theme_json?: { accentKey?: AccentKey };
  } | null;

  return (
    <AdminClient
      isPlatformAdmin={isPlatformAdmin}
      org={
        rawOrg
          ? {
              id: rawOrg.id,
              name: rawOrg.name,
              logo_url: rawOrg.logo_url,
              accentKey: rawOrg.theme_json?.accentKey ?? "emerald",
            }
          : null
      }
      rules={(rulesRes.data ?? []) as AdaptiveRuleDTO[]}
      auditLogs={(logsRes.data ?? []) as AuditLogDTO[]}
      stats={{
        foods: foodsCount.count ?? 0,
        exercises: exCount.count ?? 0,
        orgs: orgsCount.count ?? 0,
      }}
    />
  );
}
