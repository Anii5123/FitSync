import { createAdminClient } from "@/lib/supabase/admin";
import { BILLING_PLANS, computePeriodEndIso, type PaidPlanTier } from "./plans";

/**
 * Idempotently marks a Razorpay order as paid, activates the org's subscription
 * with server-trusted seat limits, and writes an immutable audit log entry.
 * Safe to invoke from BOTH /verify and /webhook (first caller wins cleanly).
 */
export async function activatePaidOrder(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  actorUserId?: string | null;
  expectedOrgId?: string | null;
}): Promise<{ ok: boolean; alreadyPaid?: boolean; planTier?: PaidPlanTier; error?: string }> {
  const admin = createAdminClient();

  const { data: order, error: lookupErr } = await admin
    .from("payment_orders")
    .select("id, organization_id, user_id, plan_tier, status")
    .eq("razorpay_order_id", params.razorpayOrderId)
    .maybeSingle();

  if (lookupErr) return { ok: false, error: lookupErr.message };
  if (!order) return { ok: false, error: "Payment order not found." };
  if (params.expectedOrgId && order.organization_id !== params.expectedOrgId) {
    return { ok: false, error: "Order does not belong to your organization." };
  }
  if (order.status === "paid") {
    return { ok: true, alreadyPaid: true, planTier: order.plan_tier as PaidPlanTier };
  }

  const nowIso = new Date().toISOString();

  // Atomically claim created/failed -> paid (blocks verify+webhook race!)
  const { data: claimed, error: claimErr } = await admin
    .from("payment_orders")
    .update({
      status: "paid",
      razorpay_payment_id: params.razorpayPaymentId,
      paid_at: nowIso,
    })
    .eq("id", order.id)
    .neq("status", "paid")
    .select("id")
    .maybeSingle();

  if (claimErr) return { ok: false, error: claimErr.message };
  if (!claimed) {
    return { ok: true, alreadyPaid: true, planTier: order.plan_tier as PaidPlanTier };
  }

  const plan = BILLING_PLANS[order.plan_tier as PaidPlanTier] ?? BILLING_PLANS.starter;
  const periodEnd = computePeriodEndIso(plan.durationDays);

  const { error: subErr } = await admin.from("subscriptions").upsert(
    {
      organization_id: order.organization_id,
      plan_tier: plan.tier,
      seat_limit: plan.seatLimit,
      status: "active",
      provider: "razorpay",
      provider_subscription_id: params.razorpayPaymentId,
      current_period_end: periodEnd,
    },
    { onConflict: "organization_id" }
  );

  if (subErr) return { ok: false, error: subErr.message };

  await admin.from("audit_logs").insert({
    organization_id: order.organization_id,
    actor_id: params.actorUserId ?? order.user_id ?? null,
    action: "billing.plan.activated",
    target_type: "subscription",
    target_id: plan.tier,
    metadata_json: {
      provider: "razorpay",
      razorpay_order_id: params.razorpayOrderId,
      razorpay_payment_id: params.razorpayPaymentId,
      seat_limit: plan.seatLimit,
      current_period_end: periodEnd,
    },
  });

  return { ok: true, planTier: plan.tier };
}
