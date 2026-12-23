import { describe, expect, it } from "vitest";
import { getAccentHex, isSafeLogoUrl, orgBrandingSchema } from "./branding";

describe("white-label branding helpers", () => {
  it("allows empty or https logo URLs and rejects javascript/http URLs", () => {
    expect(isSafeLogoUrl("")).toBe(true);
    expect(isSafeLogoUrl("https://cdn.example.com/logo.png")).toBe(true);
    expect(isSafeLogoUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeLogoUrl("http://insecure.example.com/logo.png")).toBe(false);
  });

  it("validates branding payloads and resolves safe accent hex", () => {
    const parsed = orgBrandingSchema.safeParse({
      name: "Apex Fitness",
      logoUrl: "https://example.com/a.png",
      accentKey: "cyan",
    });
    expect(parsed.success).toBe(true);
    expect(getAccentHex("cyan")).toBe("#06b6d4");
    expect(getAccentHex("unknown")).toBe("#10b981");
  });
});
