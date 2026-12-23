"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import {
  canAssignOrgRole,
  generateOrgInviteCode,
  slugifyOrgName,
  type UserRole,
} from "@/modules/tenant/rbac";

export type OrgActionResult = {
  error?: string;
  success?: string;
  code?: string;
};

const createOrgSchema = z.object({
  name: z.string().trim().min(2, "Gym/Studio name must be at least 2 characters.").max(80),
  slug: z.string().trim().max(50).optional().default(""),
});

const createInviteSchema = z.object({
  invitedRole: z.enum(["USER", "COACH", "GYM_ADMIN"]).default("USER"),
  maxUses: z.coerce.number().int().min(1).max(1000).default(25),
  expiresDays: z.coerce.number().int().min(0).max(365).default(30),
});

export async function createOrgAction(input: {
  name: string;
  slug?: string;
}): Promise<OrgActionResult> {
  const parsed = createOrgSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid details." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const slug = slugifyOrgName(parsed.data.slug || parsed.data.name);
  if (slug.length < 2) return { error: "Could not build a valid URL slug. Add letters or digits." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_organization", {
    org_name: parsed.data.name,
    org_slug: slug,
  });

  if (error) {
    return {
      error: error.message.includes("create_organization")
        ? "Run supabase/migrations/0017_phase_3_1_multitenancy.sql in Supabase first."
        : error.message,
    };
  }

  const res = data as { ok?: boolean; error?: string; name?: string } | null;
  if (!res?.ok) return { error: res?.error ?? "Could not create organization." };

  revalidatePath("/org");
  revalidatePath("/dashboard");
  return { success: `Created "${res.name}"! You are now Gym Admin.` };
}

export async function createOrgInviteAction(input: {
  invitedRole: "USER" | "COACH" | "GYM_ADMIN";
  maxUses: number;
  expiresDays: number;
}): Promise<OrgActionResult> {
  const parsed = createInviteSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid invite." };

  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.organization_id) return { error: "Create or join an organization first." };
  if (!canAssignOrgRole(profile.role as UserRole, parsed.data.invitedRole)) {
    return { error: "You do not have permission to create invites for that role." };
  }

  const code = generateOrgInviteCode(8);
  const expiresAt =
    parsed.data.expiresDays > 0
      ? new Date(Date.now() + parsed.data.expiresDays * 86400_000).toISOString()
      : null;

  const { error } = await supabase.from("org_invites").insert({
    organization_id: profile.organization_id,
    code,
    invited_role: parsed.data.invitedRole,
    max_uses: parsed.data.maxUses,
    expires_at: expiresAt,
    created_by: user.id,
  });

  if (error) return { error: error.message };

  revalidatePath("/org");
  return { success: `Invite link ready! Code: ${code}`, code };
}

export async function revokeOrgInviteAction(inviteId: string): Promise<OrgActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_invites")
    .update({ is_active: false })
    .eq("id", inviteId);

  if (error) return { error: error.message };

  revalidatePath("/org");
  return { success: "Invite link deactivated." };
}

export async function acceptOrgInviteAction(code: string): Promise<OrgActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const clean = code.trim().toUpperCase();
  if (clean.length < 4) return { error: "Enter a valid invite code." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_org_invite", { code_text: clean });

  if (error) {
    return {
      error: error.message.includes("accept_org_invite")
        ? "Run supabase/migrations/0017_phase_3_1_multitenancy.sql in Supabase first."
        : error.message,
    };
  }

  const res = data as { ok?: boolean; error?: string; org_name?: string; already_member?: boolean } | null;
  if (!res?.ok) return { error: res?.error ?? "Could not join organization." };

  revalidatePath("/org");
  revalidatePath("/dashboard");
  return {
    success: res.already_member
      ? `You're already a member of "${res.org_name}".`
      : `Welcome to "${res.org_name}"!`,
  };
}

export async function changeMemberRoleAction(
  targetUserId: string,
  newRole: "USER" | "COACH" | "GYM_ADMIN"
): Promise<OrgActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("update_org_member_role", {
    target_user_id: targetUserId,
    new_role: newRole,
  });

  if (error) return { error: error.message };
  const res = data as { ok?: boolean; error?: string } | null;
  if (!res?.ok) return { error: res?.error ?? "Could not update role." };

  revalidatePath("/org");
  return { success: "Member role updated." };
}

export async function removeMemberAction(targetUserId: string): Promise<OrgActionResult> {
  const user = await getCurrentUser();
  if (!user) return { error: "Please sign in first." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("remove_org_member", {
    target_user_id: targetUserId,
  });

  if (error) return { error: error.message };
  const res = data as { ok?: boolean; error?: string; left?: boolean } | null;
  if (!res?.ok) return { error: res?.error ?? "Could not remove member." };

  revalidatePath("/org");
  revalidatePath("/dashboard");
  return {
    success: res.left
      ? "You left the organization. All personal fitness history stays safely yours."
      : "Member detached from organization.",
  };
}
