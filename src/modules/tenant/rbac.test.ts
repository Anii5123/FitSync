import { describe, expect, it } from "vitest";
import {
  canAssignOrgRole,
  canManageOrg,
  canViewOrgRoster,
  generateOrgInviteCode,
  hasMinRole,
  slugifyOrgName,
} from "./rbac";

describe("RBAC hierarchy helpers", () => {
  it("enforces role hierarchy strictly", () => {
    expect(hasMinRole("USER", "USER")).toBe(true);
    expect(hasMinRole("USER", "COACH")).toBe(false);
    expect(hasMinRole("COACH", "COACH")).toBe(true);
    expect(hasMinRole("COACH", "GYM_ADMIN")).toBe(false);
    expect(hasMinRole("GYM_ADMIN", "COACH")).toBe(true);
    expect(hasMinRole("PLATFORM_ADMIN", "GYM_ADMIN")).toBe(true);
  });

  it("controls roster view and management access", () => {
    expect(canViewOrgRoster("USER")).toBe(false);
    expect(canViewOrgRoster("COACH")).toBe(true);
    expect(canManageOrg("COACH")).toBe(false);
    expect(canManageOrg("GYM_ADMIN")).toBe(true);
  });

  it("blocks PLATFORM_ADMIN self-escalation via org UI", () => {
    expect(canAssignOrgRole("GYM_ADMIN", "COACH")).toBe(true);
    expect(canAssignOrgRole("GYM_ADMIN", "USER")).toBe(true);
    expect(canAssignOrgRole("GYM_ADMIN", "PLATFORM_ADMIN")).toBe(false);
    expect(canAssignOrgRole("PLATFORM_ADMIN", "PLATFORM_ADMIN")).toBe(false);
    expect(canAssignOrgRole("COACH", "USER")).toBe(false);
  });

  it("slugifies gym names and generates clean invite codes", () => {
    expect(slugifyOrgName("Iron Pulse Gym & Studio!")).toBe("iron-pulse-gym-studio");
    const code = generateOrgInviteCode(8);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
  });
});
