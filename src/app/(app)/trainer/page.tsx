import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { canViewOrgRoster, type UserRole } from "@/modules/tenant/rbac";
import {
  TrainerClient,
  type ClientAssignmentDTO,
  type CoachClientMetricDTO,
  type MyCoachLinkDTO,
  type OrgMemberOption,
} from "@/components/trainer/trainer-client";

export const dynamic = "force-dynamic";

export default async function TrainerPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role as UserRole | undefined) ?? "USER";
  const hasOrg = Boolean(profile?.organization_id);
  const isStaff = hasOrg && canViewOrgRoster(role);

  let clients: CoachClientMetricDTO[] = [];
  let unassignedMembers: OrgMemberOption[] = [];
  let myCoachLinks: MyCoachLinkDTO[] = [];
  let inbox: ClientAssignmentDTO[] = [];

  if (hasOrg) {
    const [linksRes, inboxRes, metricsRes, membersRes] = await Promise.all([
      supabase
        .from("coach_clients")
        .select("id, coach_id, share_weight, share_meals, status")
        .eq("client_id", user.id)
        .eq("status", "active"),
      supabase
        .from("coach_plan_assignments")
        .select("id, plan_type, title, payload_json, status, created_at")
        .eq("client_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
      isStaff ? supabase.rpc("get_coach_client_metrics") : Promise.resolve({ data: [] }),
      isStaff ? supabase.rpc("get_my_org_members") : Promise.resolve({ data: [] }),
    ]);

    myCoachLinks = (linksRes.data ?? []) as MyCoachLinkDTO[];
    inbox = (inboxRes.data ?? []) as ClientAssignmentDTO[];
    clients = (metricsRes.data ?? []) as CoachClientMetricDTO[];

    const assignedIds = new Set(clients.map((c) => c.client_id));
    unassignedMembers = ((membersRes.data ?? []) as OrgMemberOption[]).filter(
      (m) => m.user_id !== user.id && !assignedIds.has(m.user_id)
    );
  }

  return (
    <TrainerClient
      isStaff={isStaff}
      hasOrg={hasOrg}
      clients={clients}
      unassignedMembers={unassignedMembers}
      myCoachLinks={myCoachLinks}
      inbox={inbox}
    />
  );
}
