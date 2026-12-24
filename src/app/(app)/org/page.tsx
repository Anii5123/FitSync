import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getPublicEnv } from "@/lib/env";
import { canManageOrg, canViewOrgRoster, type UserRole } from "@/modules/tenant/rbac";
import { isRazorpayConfigured } from "@/modules/billing/razorpay";
import type { PaymentOrderDTO } from "@/components/org/org-billing-panel";
import {
  OrgClient,
  type OrgInviteDTO,
  type OrgMemberDTO,
  type OrgSubscriptionDTO,
  type OrgSummary,
} from "@/components/org/org-client";

export const dynamic = "force-dynamic";

export default async function OrgPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  const currentRole = ((profile?.role as UserRole | undefined) ?? "USER");
  const orgId = profile?.organization_id as string | null;

  let org: OrgSummary | null = null;
  let members: OrgMemberDTO[] = [];
  let invites: OrgInviteDTO[] = [];
  let subscription: OrgSubscriptionDTO | null = null;
  let payments: PaymentOrderDTO[] = [];

  if (orgId) {
    const [{ data: orgRow }, membersRes, invitesRes, subRes, payRes] = await Promise.all([
      supabase
        .from("organizations")
        .select("id, name, slug, status")
        .eq("id", orgId)
        .maybeSingle(),
      canViewOrgRoster(currentRole)
        ? supabase.rpc("get_my_org_members")
        : Promise.resolve({ data: [] as OrgMemberDTO[] }),
      canManageOrg(currentRole)
        ? supabase
            .from("org_invites")
            .select("id, code, invited_role, max_uses, uses_count, expires_at, is_active, created_at")
            .eq("organization_id", orgId)
            .order("created_at", { ascending: false })
            .limit(30)
        : Promise.resolve({ data: [] as OrgInviteDTO[] }),
      canManageOrg(currentRole)
        ? supabase
            .from("subscriptions")
            .select("plan_tier, seat_limit, status, current_period_end")
            .eq("organization_id", orgId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      canManageOrg(currentRole)
        ? supabase
            .from("payment_orders")
            .select("id, plan_tier, amount_paise, status, razorpay_payment_id, created_at")
            .eq("organization_id", orgId)
            .order("created_at", { ascending: false })
            .limit(10)
        : Promise.resolve({ data: [] as PaymentOrderDTO[] }),
    ]);

    org = (orgRow as OrgSummary | null) ?? null;
    members = ((membersRes.data ?? []) as OrgMemberDTO[]);
    invites = ((invitesRes.data ?? []) as OrgInviteDTO[]);
    subscription = (subRes.data as OrgSubscriptionDTO | null) ?? null;
    payments = ((payRes.data ?? []) as PaymentOrderDTO[]);
  }

  let appUrl = "https://fitsync-chi-ten.vercel.app";
  try {
    appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL;
  } catch {
    // fallback above
  }

  return (
    <OrgClient
      currentUserId={user.id}
      currentRole={currentRole}
      org={org}
      members={members}
      invites={invites}
      subscription={subscription}
      razorpayReady={isRazorpayConfigured()}
      payments={payments}
      appUrl={appUrl}
    />
  );
}
