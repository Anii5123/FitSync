"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Receipt, ShieldCheck } from "lucide-react";
import { BILLING_PLANS, type PaidPlanTier } from "@/modules/billing/plans";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export interface PaymentOrderDTO {
  id: string;
  plan_tier: string;
  amount_paise: number;
  status: string;
  razorpay_payment_id: string | null;
  created_at: string;
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function OrgBillingPanel({
  razorpayReady,
  currentTier,
  payments,
}: {
  razorpayReady: boolean;
  currentTier: string;
  payments: PaymentOrderDTO[];
}) {
  const router = useRouter();
  const [busyTier, setBusyTier] = useState<PaidPlanTier | null>(null);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleCheckout(planTier: PaidPlanTier) {
    setNotice(null);
    setBusyTier(planTier);

    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setNotice({ type: "err", text: "Could not load Razorpay Checkout script. Check network." });
        return;
      }

      const orderRes = await fetch("/api/billing/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier }),
      });
      const orderData = (await orderRes.json()) as {
        error?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        planName?: string;
        orgName?: string;
        prefill?: { name?: string; email?: string };
      };

      if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
        setNotice({ type: "err", text: orderData.error ?? "Failed to initiate payment." });
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency ?? "INR",
        name: orderData.orgName ?? "FitSync",
        description: `${orderData.planName ?? planTier} (30 days)`,
        order_id: orderData.orderId,
        prefill: orderData.prefill ?? {},
        theme: { color: "#10b981" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/billing/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const verifyData = (await verifyRes.json()) as { ok?: boolean; error?: string };
          if (!verifyRes.ok || !verifyData.ok) {
            setNotice({
              type: "err",
              text: verifyData.error ?? "Payment received but verification failed. Contact support.",
            });
          } else {
            setNotice({
              type: "ok",
              text: `Payment verified! Your gym plan is now upgraded to ${orderData.planName}.`,
            });
            router.refresh();
          }
        },
        modal: {
          ondismiss: () => setBusyTier(null),
        },
      });

      rzp.open();
    } catch (err) {
      setNotice({
        type: "err",
        text: err instanceof Error ? err.message : "Payment could not be started.",
      });
    } finally {
      setBusyTier(null);
    }
  }

  return (
    <div className="mt-4 space-y-4 border-t border-[#1e3346]/70 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
          Upgrade via Razorpay (INR)
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
          <ShieldCheck className="h-3 w-3 text-emerald-400" /> HMAC-SHA256 verified server-side
        </span>
      </div>

      {!razorpayReady && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
          Add <code className="text-amber-100">RAZORPAY_KEY_ID</code>,{" "}
          <code className="text-amber-100">RAZORPAY_KEY_SECRET</code>, and{" "}
          <code className="text-amber-100">RAZORPAY_WEBHOOK_SECRET</code> in Vercel env vars to
          enable live/test checkout.
        </p>
      )}

      {notice && (
        <p
          className={cn(
            "rounded-xl px-3 py-2 text-xs",
            notice.type === "ok"
              ? "border border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
              : "border border-rose-500/30 bg-rose-500/10 text-rose-300"
          )}
        >
          {notice.text}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {(["starter", "pro"] as PaidPlanTier[]).map((tierKey) => {
          const plan = BILLING_PLANS[tierKey];
          const isCurrent = currentTier === tierKey;
          return (
            <div
              key={tierKey}
              className={cn(
                "flex flex-col justify-between rounded-xl border p-4",
                isCurrent
                  ? "border-emerald-500/40 bg-emerald-500/5"
                  : "border-[#1e3346] bg-[#07111a]/70"
              )}
            >
              <div>
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-bold text-white">{plan.name}</p>
                  <p className="text-base font-extrabold tabular-nums text-emerald-300">
                    ₹{plan.priceInr.toLocaleString("en-IN")}
                    <span className="text-[10px] font-normal text-slate-400"> / 30d</span>
                  </p>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{plan.summary}</p>
              </div>
              <button
                type="button"
                disabled={!razorpayReady || busyTier !== null}
                onClick={() => handleCheckout(tierKey)}
                className={cn(
                  "mt-3 rounded-lg py-2 text-xs font-bold transition-colors disabled:opacity-45",
                  isCurrent
                    ? "border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
                    : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                )}
              >
                {busyTier === tierKey
                  ? "Opening Checkout..."
                  : isCurrent
                    ? "Renew 30 Days"
                    : `Upgrade to ${plan.name}`}
              </button>
            </div>
          );
        })}
      </div>

      {payments.length > 0 && (
        <div className="pt-2">
          <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Receipt className="h-3.5 w-3.5" /> Recent Payments
          </p>
          <div className="divide-y divide-[#1e3346] rounded-xl border border-[#1e3346] bg-[#07111a]/50 px-3">
            {payments.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold capitalize text-white">{p.plan_tier}</span>
                  <span className="ml-2 tabular-nums text-slate-400">
                    ₹{(p.amount_paise / 100).toLocaleString("en-IN")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                      p.status === "paid"
                        ? "bg-emerald-500/15 text-emerald-300"
                        : p.status === "failed"
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-slate-500/15 text-slate-300"
                    )}
                  >
                    {p.status}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(p.created_at).toLocaleDateString("en-IN")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
