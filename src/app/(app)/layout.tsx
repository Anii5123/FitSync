import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-nav";
import { signOutAction } from "@/app/(auth)/actions";
import { getCurrentUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let userEmail: string | null = null;
  let displayName = "Athlete";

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
      .select("full_name, username")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.full_name || profile?.username) {
      displayName = profile.full_name || profile.username;
    }
  }

  return (
    <AppShell userEmail={userEmail} displayName={displayName} signOutAction={signOutAction}>
      {children}
    </AppShell>
  );
}
