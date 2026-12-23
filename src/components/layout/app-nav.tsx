"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Building2,
  ClipboardList,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCog,
  Users,
  Utensils,
  X,
  type LucideIcon,
} from "lucide-react";
import { FitSyncLogo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  section: string;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Core",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, section: "Core" },
      { href: "/nutrition", label: "Nutrition", icon: Utensils, section: "Core" },
      { href: "/workouts", label: "Workouts", icon: Dumbbell, section: "Core" },
      { href: "/coach", label: "Coach", icon: Sparkles, section: "Core" },
    ],
  },
  {
    title: "Social & Insights",
    items: [
      { href: "/buddies", label: "Buddies", icon: Users, section: "Social & Insights" },
      { href: "/challenges", label: "Challenges", icon: Trophy, section: "Social & Insights" },
      { href: "/progress", label: "Progress", icon: Scale, section: "Social & Insights" },
      { href: "/reports", label: "Reports", icon: BarChart3, section: "Social & Insights" },
    ],
  },
  {
    title: "Account",
    items: [
      { href: "/org", label: "Gym / Org", icon: Building2, section: "Account" },
      { href: "/trainer", label: "Trainer", icon: ClipboardList, section: "Account" },
      { href: "/admin", label: "Admin", icon: ShieldCheck, section: "Account" },
      { href: "/onboarding", label: "Profile", icon: UserCog, section: "Account" },
      { href: "/settings", label: "Settings", icon: Settings, section: "Account" },
    ],
  },
];

const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

const MOBILE_BOTTOM_ITEMS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/nutrition", label: "Meals", icon: Utensils },
  { href: "/workouts", label: "Train", icon: Dumbbell },
  { href: "/buddies", label: "Buddies", icon: Users },
  { href: "/coach", label: "Coach", icon: Sparkles },
];

function isRouteActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getInitials(name: string, email: string | null): string {
  const src = name.trim() || email || "FS";
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function AppShell({
  userEmail,
  displayName,
  userRole = "USER",
  orgBrand = null,
  signOutAction,
  children,
}: {
  userEmail: string | null;
  displayName: string;
  userRole?: string;
  orgBrand?: { name: string; logoUrl: string | null; accentHex: string } | null;
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Close mobile drawer automatically when route changes
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const activeItem =
    ALL_NAV_ITEMS.find((item) => isRouteActive(pathname, item.href)) ?? ALL_NAV_ITEMS[0];
  const initials = getInitials(displayName, userEmail);

  return (
    <div className="flex min-h-screen w-full text-slate-100">
      {/* ─── Desktop Fixed Left Sidebar (lg+) ─────────────────────── */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#1e3346]/80 lg:bg-[#091520]/90 lg:backdrop-blur-md print:hidden">
        <div className="flex h-16 items-center border-b border-[#1e3346]/70 px-5">
          {orgBrand ? (
            <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
              {orgBrand.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={orgBrand.logoUrl}
                  alt={orgBrand.name}
                  className="h-8 w-8 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-slate-950"
                  style={{ backgroundColor: orgBrand.accentHex }}
                >
                  {orgBrand.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-white">{orgBrand.name}</p>
                <p className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                  Powered by FitSync
                </p>
              </div>
            </Link>
          ) : (
            <FitSyncLogo />
          )}
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Primary">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map(({ href, label, icon: Icon }) => {
                  const active = isRouteActive(pathname, href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors",
                        active
                          ? "bg-emerald-500/12 font-semibold text-emerald-300 ring-1 ring-emerald-500/25"
                          : "text-slate-400 hover:bg-[#10202f] hover:text-slate-100"
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-emerald-400" />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active ? "text-emerald-400" : "text-slate-400 group-hover:text-slate-200"
                        )}
                      />
                      <span className="truncate">{label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Footer */}
        <div className="border-t border-[#1e3346]/70 p-3">
          <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-[#0d1a26] px-2.5 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/30">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-semibold text-white">{displayName}</p>
                {userRole !== "USER" && (
                  <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                    {userRole.replace("_", " ")}
                  </span>
                )}
              </div>
              {userEmail && <p className="truncate text-[10px] text-slate-400">{userEmail}</p>}
            </div>
          </div>
          <form action={signOutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* ─── Main Column (Topbar + Content + Mobile Bottom Nav) ───── */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        {/* Slim Sticky Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#1e3346]/80 bg-[#07111a]/75 px-4 backdrop-blur-md sm:px-6 lg:h-16 lg:px-8 print:hidden">
          {/* Mobile / Tablet: Brand Logo */}
          <div className="flex items-center gap-3 lg:hidden">
            {orgBrand ? (
              <Link href="/dashboard" className="flex items-center gap-2">
                {orgBrand.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={orgBrand.logoUrl}
                    alt={orgBrand.name}
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                ) : (
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-[10px] font-extrabold text-slate-950"
                    style={{ backgroundColor: orgBrand.accentHex }}
                  >
                    {orgBrand.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="max-w-[140px] truncate text-sm font-bold text-white">
                  {orgBrand.name}
                </span>
              </Link>
            ) : (
              <FitSyncLogo />
            )}
          </div>

          {/* Desktop: Clear Section & Page Breadcrumb */}
          <div className="hidden min-w-0 items-center gap-2 lg:flex">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {activeItem.section}
            </span>
            <span className="text-slate-600">/</span>
            <span className="truncate text-sm font-semibold text-white">{activeItem.label}</span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {/* Desktop quick shortcuts */}
            <div className="hidden items-center gap-2 lg:flex">
              <Link
                href="/reports"
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  isRouteActive(pathname, "/reports")
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-[#1e3346] bg-[#0d1a26] text-slate-300 hover:border-slate-500 hover:text-white"
                )}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                Reports
              </Link>
              <Link
                href="/settings"
                aria-label="Settings"
                className={cn(
                  "inline-flex items-center justify-center rounded-lg border p-1.5 transition-colors",
                  isRouteActive(pathname, "/settings")
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : "border-[#1e3346] bg-[#0d1a26] text-slate-300 hover:border-slate-500 hover:text-white"
                )}
              >
                <Settings className="h-4 w-4" />
              </Link>
            </div>

            {/* Mobile / Tablet: Clean single Menu button opening full drawer */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#1e3346] bg-[#0d1a26] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-white lg:hidden"
            >
              <Menu className="h-4 w-4" />
              <span>Menu</span>
            </button>
          </div>
        </header>

        {/* Consistent Content Orientation Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
          {children}
        </main>
      </div>

      {/* ─── Mobile / Tablet Slide-Over Drawer ────────────────────── */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 flex w-72 max-w-[85vw] flex-col border-l border-[#1e3346] bg-[#091520] shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-[#1e3346] px-4">
              {orgBrand ? (
                <div className="flex min-w-0 items-center gap-2">
                  {orgBrand.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={orgBrand.logoUrl}
                      alt={orgBrand.name}
                      className="h-7 w-7 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold text-slate-950"
                      style={{ backgroundColor: orgBrand.accentHex }}
                    >
                      {orgBrand.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className="truncate text-sm font-bold text-white">{orgBrand.name}</span>
                </div>
              ) : (
                <FitSyncLogo />
              )}
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg border border-[#1e3346] bg-[#0d1a26] p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                    {group.title}
                  </p>
                  <div className="space-y-1">
                    {group.items.map(({ href, label, icon: Icon }) => {
                      const active = isRouteActive(pathname, href);
                      return (
                        <Link
                          key={href}
                          href={href}
                          className={cn(
                            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                            active
                              ? "bg-emerald-500/15 font-semibold text-emerald-300 ring-1 ring-emerald-500/25"
                              : "text-slate-300 hover:bg-[#10202f] hover:text-white"
                          )}
                        >
                          <Icon className={cn("h-4 w-4", active ? "text-emerald-400" : "text-slate-400")} />
                          <span>{label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            <div className="border-t border-[#1e3346] p-4">
              <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-[#0d1a26] px-3 py-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-xs font-bold text-emerald-300">
                  {initials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{displayName}</p>
                  {userEmail && <p className="truncate text-[10px] text-slate-400">{userEmail}</p>}
                </div>
              </div>
              <form action={signOutAction}>
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ─── Mobile Bottom Primary Bar (< lg) ─────────────────────── */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#1e3346] bg-[#07111a]/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden print:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {MOBILE_BOTTOM_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isRouteActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition-colors",
                  active ? "text-emerald-300" : "text-slate-400 hover:text-slate-200"
                )}
              >
                {active && (
                  <span className="absolute -top-1.5 h-0.5 w-7 rounded-full bg-emerald-400" />
                )}
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
