"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Dumbbell,
  LayoutDashboard,
  Scale,
  Sparkles,
  Trophy,
  UserCog,
  Users,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";

const desktopNavItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/nutrition", label: "Nutrition", icon: Utensils },
  { href: "/workouts", label: "Workouts", icon: Dumbbell },
  { href: "/coach", label: "Coach", icon: Sparkles },
  { href: "/buddies", label: "Buddies", icon: Users },
  { href: "/challenges", label: "Challenges", icon: Trophy },
  { href: "/progress", label: "Progress", icon: Scale },
  { href: "/reports", label: "Reports", icon: BarChart3 },
  { href: "/onboarding", label: "Profile", icon: UserCog },
];

const mobileNavItems = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/nutrition", label: "Meals", icon: Utensils },
  { href: "/workouts", label: "Train", icon: Dumbbell },
  { href: "/buddies", label: "Buddies", icon: Users },
  { href: "/coach", label: "Coach", icon: Sparkles },
];

export function DesktopNav() {
  const pathname = usePathname();
  return (
    <nav className="hidden items-center gap-1 md:flex">
      {desktopNavItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              active
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-slate-400 hover:bg-[#132433] hover:text-white"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#1e3346] bg-[#07111a]/95 px-2 py-2 backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {mobileNavItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition-colors",
                active ? "bg-emerald-500/15 text-emerald-300" : "text-slate-400"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
