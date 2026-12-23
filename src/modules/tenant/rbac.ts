export type UserRole = "USER" | "COACH" | "GYM_ADMIN" | "PLATFORM_ADMIN";

export const ROLE_RANK: Record<UserRole, number> = {
  USER: 1,
  COACH: 2,
  GYM_ADMIN: 3,
  PLATFORM_ADMIN: 4,
};

export const ROLE_LABELS: Record<UserRole, string> = {
  USER: "Member",
  COACH: "Coach",
  GYM_ADMIN: "Gym Admin",
  PLATFORM_ADMIN: "Platform Admin",
};

export function hasMinRole(role: string | null | undefined, minRole: UserRole): boolean {
  const safe = (role ?? "USER") as UserRole;
  return (ROLE_RANK[safe] ?? 0) >= ROLE_RANK[minRole];
}

export function canViewOrgRoster(role: string | null | undefined): boolean {
  return hasMinRole(role, "COACH");
}

export function canManageOrg(role: string | null | undefined): boolean {
  return hasMinRole(role, "GYM_ADMIN");
}

/**
 * Ensures nobody can assign PLATFORM_ADMIN via org management UI,
 * and only GYM_ADMIN / PLATFORM_ADMIN can modify org roles.
 */
export function canAssignOrgRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (!canManageOrg(actorRole)) return false;
  if (targetRole === "PLATFORM_ADMIN") return false;
  return targetRole === "USER" || targetRole === "COACH" || targetRole === "GYM_ADMIN";
}

export function slugifyOrgName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateOrgInviteCode(length = 8): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return out;
}
