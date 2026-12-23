import Link from "next/link";
import { redirect } from "next/navigation";
import { BarChart3, LogOut, Scale, Settings, UserCog } from "lucide-react";
import { FitSyncLogo } from "@/components/ui/logo";
import { DesktopNav, MobileBottomNav } from "@/components/layout/app-nav";
import { signOutAction } from "@/app/(auth)/actions";
import { getCurrentUser } from "@/lib/supabase/auth";
import { isSupabaseConfigured } from "@/lib/env";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  let userEmail: string | null = null;

  if (isSupabaseConfigured()) {
    const user = await getCurrentUser();

    if (!user) {
      redirect("/login");
    }
    userEmail = user.email ?? null;
  }

  return (
    <div className="min-h-screen bg-[#07111a] pb-20 md:pb-8">
      <header className="sticky top-0 z-30 border-b border-[#1e3346] bg-[#07111a]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <FitSyncLogo />
            <DesktopNav />
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {userEmail && (
              <span className="hidden text-xs text-slate-400 sm:inline">{userEmail}</span>
            )}
            <Link
              href="/reports"
              aria-label="Reports"
              className="inline-flex items-center rounded-lg border border-[#1e3346] bg-[#0d1a26] p-1.5 text-slate-300 transition-colors hover:text-white md:hidden"
            >
              <BarChart3 className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/settings"
              aria-label="Settings"
              title="Settings & Privacy"
              className="inline-flex items-center rounded-lg border border-[#1e3346] bg-[#0d1a26] p-1.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/progress"
              aria-label="Progress"
              className="inline-flex items-center rounded-lg border border-[#1e3346] bg-[#0d1a26] p-1.5 text-slate-300 transition-colors hover:text-white md:hidden"
            >
              <Scale className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/onboarding"
              aria-label="Profile"
              className="inline-flex items-center rounded-lg border border-[#1e3346] bg-[#0d1a26] p-1.5 text-slate-300 transition-colors hover:text-white md:hidden"
            >
              <UserCog className="h-3.5 w-3.5" />
            </Link>
            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1e3346] bg-[#0d1a26] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      <MobileBottomNav />
    </div>
  );
}
