import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-nav";
import { signOutAction } from "@/app/(auth)/actions";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let userEmail: string | null = null;
  let displayName = "Athlete";
  let userRole = "USER";
  let orgBrand: { name: string; logoUrl: string | null; accentHex: string } | null = null;

  if (isSupabaseConfigured()) {
    const user = await getCurrentUser();

    if (!user) {
      redirect("/login");
    }
    userEmail = user.email ?? null;
    displayName = user.email?.split("@")[0] ?? "Athlete";

    const supabase = await createClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name, username, role, organization_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.full_name || profile?.username) {
      displayName = profile.full_name || profile.username;
    }
    if (profile?.role) {
      userRole = String(profile.role);
    }
    if (profile?.organization_id) {
      const { data: orgRow } = await supabase
        .from("organizations")
        .select("name, logo_url, theme_json")
        .eq("id", profile.organization_id)
        .maybeSingle();
      if (orgRow?.name) {
        const theme = (orgRow.theme_json ?? {}) as { accentKey?: string };
        const colorMap: Record<string, string> = {
          emerald: "#10b981",
          cyan: "#06b6d4",
          amber: "#f59e0b",
          violet: "#8b5cf6",
          rose: "#f43f5e",
        };
        orgBrand = {
          name: orgRow.name,
          logoUrl: orgRow.logo_url ?? null,
          accentHex: colorMap[theme.accentKey ?? "emerald"] ?? "#10b981",
        };
      }
    }
  }

  return (
    <AppShell
      userEmail={userEmail}
      displayName={displayName}
      userRole={userRole}
      orgBrand={orgBrand}
      signOutAction={signOutAction}
    >
      {children}
    </AppShell>
  );
}
