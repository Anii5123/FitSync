import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/auth";
import { canManageOrg, type UserRole } from "@/modules/tenant/rbac";
import { BILLING_PLANS } from "@/modules/billing/plans";
import {
  createRazorpayOrder,
  getRazorpayPublicKeyId,
  isRazorpayConfigured,
} from "@/modules/billing/razorpay";

export const dynamic = "force-dynamic";

const createOrderBodySchema = z.object({
  planTier: z.enum(["starter", "pro"]),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      { error: "Razorpay keys are not configured yet (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createOrderBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Select a valid plan tier (starter or pro)." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id, role, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile?.organization_id || !canManageOrg(profile.role as UserRole)) {
    return NextResponse.json(
      { error: "Only Gym Admins inside an organization can purchase a gym plan." },
      { status: 403 }
    );
  }

  const { data: org } = await supabase
    .from("organizations")
    .select("id, name")
    .eq("id", profile.organization_id)
    .maybeSingle();

  const plan = BILLING_PLANS[parsed.data.planTier];
  const receipt = `fs_${profile.organization_id.slice(0, 8)}_${Date.now()}`;

  try {
    const rzpOrder = await createRazorpayOrder({
      amountPaise: plan.amountPaise,
      currency: "INR",
      receipt,
      notes: {
        organization_id: profile.organization_id,
        plan_tier: plan.tier,
        user_id: user.id,
      },
    });

    const admin = createAdminClient();
    const { error: dbErr } = await admin.from("payment_orders").insert({
      organization_id: profile.organization_id,
      user_id: user.id,
      plan_tier: plan.tier,
      amount_paise: plan.amountPaise,
      currency: "INR",
      razorpay_order_id: rzpOrder.id,
      status: "created",
    });

    if (dbErr) {
      return NextResponse.json(
        {
          error: dbErr.message.includes("payment_orders")
            ? "Run supabase/migrations/0024_razorpay_payments.sql in Supabase SQL Editor first."
            : dbErr.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: getRazorpayPublicKeyId(),
      planTier: plan.tier,
      planName: plan.name,
      orgName: org?.name ?? "FitSync Gym",
      prefill: {
        name: profile.full_name || "",
        email: user.email || "",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create Razorpay order." },
      { status: 502 }
    );
  }
}
