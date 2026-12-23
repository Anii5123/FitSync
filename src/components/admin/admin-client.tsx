"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Database,
  FileText,
  Palette,
  Plus,
  ShieldCheck,
  Sliders,
  X,
} from "lucide-react";
import {
  createGlobalFoodAction,
  toggleAdaptiveRuleAction,
  updateOrgBrandingAction,
  type AdminActionResult,
} from "@/app/(app)/admin/actions";
import { ACCENT_PRESETS, type AccentKey } from "@/modules/tenant/branding";
import { cn } from "@/lib/utils";

export interface AdaptiveRuleDTO {
  rule_code: string;
  label: string;
  description: string;
  enabled: boolean;
}

export interface AuditLogDTO {
  id: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export function AdminClient({
  isPlatformAdmin,
  org,
  rules,
  auditLogs,
  stats,
}: {
  isPlatformAdmin: boolean;
  org: { id: string; name: string; logo_url: string | null; accentKey: AccentKey } | null;
  rules: AdaptiveRuleDTO[];
  auditLogs: AuditLogDTO[];
  stats: { foods: number; exercises: number; orgs: number };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"branding" | "rules" | "catalog" | "audit">(
    org ? "branding" : isPlatformAdmin ? "rules" : "audit"
  );
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Branding state
  const [brandName, setBrandName] = useState(org?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(org?.logo_url ?? "");
  const [accentKey, setAccentKey] = useState<AccentKey>(org?.accentKey ?? "emerald");

  // Global food quick-add
  const [foodName, setFoodName] = useState("");
  const [foodDiet, setFoodDiet] = useState<"vegetarian" | "eggetarian" | "non_vegetarian">(
    "vegetarian"
  );
  const [foodCals, setFoodCals] = useState(120);
  const [foodPro, setFoodPro] = useState(6);
  const [foodCarbs, setFoodCarbs] = useState(18);
  const [foodFat, setFoodFat] = useState(2);
  const [servingName, setServingName] = useState("katori");
  const [servingGrams, setServingGrams] = useState(150);

  function notify(res: AdminActionResult) {
    if (res.error) setNotice({ type: "err", text: res.error });
    else if (res.success) setNotice({ type: "ok", text: res.success });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
          <ShieldCheck className="h-3.5 w-3.5" />
          {isPlatformAdmin ? "Platform Admin Console" : "Gym Admin Console"}
        </div>
        <h1 className="mt-1 text-2xl font-bold text-white">White-Label Branding &amp; Admin</h1>
        <p className="text-xs text-slate-400">
          Customize gym branding, inspect immutable audit logs, and manage global platform rules &amp;
          catalogs.
        </p>
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-3 gap-3">
        <StatTile label="Global Foods" value={stats.foods} />
        <StatTile label="Global Exercises" value={stats.exercises} />
        <StatTile label={isPlatformAdmin ? "Organizations" : "Audit Events"} value={isPlatformAdmin ? stats.orgs : auditLogs.length} />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#1e3346] pb-3">
        {org && (
          <TabButton active={tab === "branding"} onClick={() => setTab("branding")} icon={Palette}>
            Branding
          </TabButton>
        )}
        {isPlatformAdmin && (
          <>
            <TabButton active={tab === "rules"} onClick={() => setTab("rules")} icon={Sliders}>
              Adaptive Rules
            </TabButton>
            <TabButton active={tab === "catalog"} onClick={() => setTab("catalog")} icon={Database}>
              Global Catalog
            </TabButton>
          </>
        )}
        <TabButton active={tab === "audit"} onClick={() => setTab("audit")} icon={FileText}>
          Audit Logs ({auditLogs.length})
        </TabButton>
      </div>

      {notice && (
        <div
          className={cn(
            "flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs",
            notice.type === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/30 bg-rose-500/10 text-rose-300"
          )}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* BRANDING TAB */}
      {tab === "branding" && org && (
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Gym / Studio Display Name</label>
              <input
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Logo URL <span className="text-slate-500">(https:// optional)</span>
              </label>
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://yourgym.com/logo.png"
                className="w-full rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs text-slate-300">Accent Color</p>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setAccentKey(p.key)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors",
                    accentKey === p.key
                      ? "border-white/50 bg-[#132433] text-white"
                      : "border-[#1e3346] bg-[#07111a] text-slate-400 hover:text-white"
                  )}
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: p.hex }}
                  />
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live preview chip */}
          <div className="flex items-center gap-3 rounded-xl border border-[#1e3346] bg-[#07111a]/70 px-4 py-3">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt="Gym logo preview"
                className="h-8 w-8 rounded-lg object-cover"
              />
            ) : (
              <div
                className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold text-slate-950"
                style={{
                  backgroundColor:
                    ACCENT_PRESETS.find((p) => p.key === accentKey)?.hex ?? "#10b981",
                }}
              >
                {(brandName || "G").slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-bold text-white">{brandName || "Your Gym"}</p>
              <p className="text-[10px] text-slate-400">White-label sidebar badge preview</p>
            </div>
          </div>

          <button
            type="button"
            disabled={isPending || brandName.trim().length < 2}
            onClick={() =>
              startTransition(async () =>
                notify(await updateOrgBrandingAction({ name: brandName, logoUrl, accentKey }))
              )
            }
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            {isPending ? "Saving..." : "Save Branding"}
          </button>
        </section>
      )}

      {/* ADAPTIVE RULES TAB */}
      {tab === "rules" && isPlatformAdmin && (
        <section className="space-y-2.5 rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          {rules.map((r) => (
            <label
              key={r.rule_code}
              className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#1e3346] bg-[#07111a]/60 px-4 py-3"
            >
              <div>
                <p className="text-xs font-bold text-white">
                  {r.label}{" "}
                  <span className="ml-1 font-mono text-[10px] text-slate-500">{r.rule_code}</span>
                </p>
                <p className="text-[11px] text-slate-400">{r.description}</p>
              </div>
              <input
                type="checkbox"
                checked={r.enabled}
                disabled={isPending}
                onChange={(e) =>
                  startTransition(async () =>
                    notify(await toggleAdaptiveRuleAction(r.rule_code, e.target.checked))
                  )
                }
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
          ))}
        </section>
      )}

      {/* GLOBAL CATALOG TAB */}
      {tab === "catalog" && isPlatformAdmin && (
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            <Plus className="h-3.5 w-3.5" /> Add Verified Global Indian Food
          </div>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <input
              type="text"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="Food name (e.g., Sattu Drink)"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white sm:col-span-2"
            />
            <select
              value={foodDiet}
              onChange={(e) =>
                setFoodDiet(e.target.value as "vegetarian" | "eggetarian" | "non_vegetarian")
              }
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
            >
              <option value="vegetarian">Vegetarian</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="non_vegetarian">Non-Vegetarian</option>
            </select>
            <input
              type="number"
              value={foodCals}
              onChange={(e) => setFoodCals(Number(e.target.value))}
              placeholder="kcal / 100g"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
            />
            <input
              type="number"
              value={foodPro}
              onChange={(e) => setFoodPro(Number(e.target.value))}
              placeholder="Protein / 100g"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
            />
            <input
              type="number"
              value={foodCarbs}
              onChange={(e) => setFoodCarbs(Number(e.target.value))}
              placeholder="Carbs / 100g"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
            />
            <input
              type="number"
              value={foodFat}
              onChange={(e) => setFoodFat(Number(e.target.value))}
              placeholder="Fat / 100g"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
            />
            <input
              type="text"
              value={servingName}
              onChange={(e) => setServingName(e.target.value)}
              placeholder="Serving unit"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
            />
            <input
              type="number"
              value={servingGrams}
              onChange={(e) => setServingGrams(Number(e.target.value))}
              placeholder="Serving grams"
              className="rounded-xl border border-[#1e3346] bg-[#07111a] px-3 py-2 text-white"
            />
          </div>
          <button
            type="button"
            disabled={isPending || foodName.trim().length < 2}
            onClick={() =>
              startTransition(async () => {
                const res = await createGlobalFoodAction({
                  name: foodName,
                  category: "indian_staple",
                  dietType: foodDiet,
                  caloriesPer100g: foodCals,
                  proteinG: foodPro,
                  carbsG: foodCarbs,
                  fatG: foodFat,
                  servingName,
                  servingGrams,
                });
                notify(res);
                if (!res.error) setFoodName("");
              })
            }
            className="rounded-xl bg-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Add Global Food
          </button>
        </section>
      )}

      {/* AUDIT LOGS TAB */}
      {tab === "audit" && (
        <section className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-5">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">
              No audit events recorded yet. Admin changes appear here permanently.
            </p>
          ) : (
            <div className="divide-y divide-[#1e3346]">
              {auditLogs.map((l) => (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-semibold text-emerald-300">{l.action}</span>
                    <span className="ml-2 text-slate-400">
                      {l.target_type}
                      {l.target_id ? ` · ${l.target_id.slice(0, 18)}` : ""}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {new Date(l.created_at).toLocaleString("en-IN")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon: Icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors",
        active
          ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30"
          : "bg-[#0d1a26] text-slate-400 hover:text-white"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-[#1e3346] bg-[#0d1a26] p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-white">{value}</p>
    </div>
  );
}
