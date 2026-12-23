import { z } from "zod";

export const ACCENT_PRESETS = [
  { key: "emerald", label: "Emerald", hex: "#10b981" },
  { key: "cyan", label: "Cyan", hex: "#06b6d4" },
  { key: "amber", label: "Amber", hex: "#f59e0b" },
  { key: "violet", label: "Violet", hex: "#8b5cf6" },
  { key: "rose", label: "Rose", hex: "#f43f5e" },
] as const;

export type AccentKey = (typeof ACCENT_PRESETS)[number]["key"];

export function isSafeLogoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export const orgBrandingSchema = z.object({
  name: z.string().trim().min(2, "Display name must be at least 2 characters.").max(80),
  logoUrl: z
    .string()
    .trim()
    .max(300)
    .refine(isSafeLogoUrl, "Logo URL must be a valid https:// URL.")
    .optional()
    .default(""),
  accentKey: z.enum(["emerald", "cyan", "amber", "violet", "rose"]).default("emerald"),
});

export function getAccentHex(accentKey: string | undefined | null): string {
  return ACCENT_PRESETS.find((p) => p.key === accentKey)?.hex ?? "#10b981";
}
