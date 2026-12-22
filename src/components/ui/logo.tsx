import Link from "next/link";
import { cn } from "@/lib/utils";

export function FitSyncLogo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5 group", className)}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition-transform group-hover:scale-105">
        FS
      </span>
      {!compact && (
        <span className="text-lg font-extrabold tracking-tight text-white">
          Fit<span className="text-emerald-400">Sync</span>
        </span>
      )}
    </Link>
  );
}
