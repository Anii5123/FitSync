import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyWebhookSignature } from "@/modules/billing/razorpay";
import { activatePaidOrder } from "@/modules/billing/activate";

export const dynamic = "force-dynamic";

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: {
      entity?: {
        id?: string;
        order_id?: string;
        status?: string;
      };
    };
    order?: {
      entity?: {
        id?: string;
      };
    };
  };
}

export async function POST(request: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return NextResponse.json({ error: "RAZORPAY_WEBHOOK_SECRET not configured." }, { status: 503 });
  }

  const signature = request.headers.get("x-razorpay-signature") ?? "";
  const rawBody = await request.text();

  const valid = verifyWebhookSignature({ rawBody, signature, webhookSecret });
  if (!valid) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: RazorpayWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const event = payload.event ?? "";
  const payment = payload.payload?.payment?.entity;
  const orderId = payment?.order_id ?? payload.payload?.order?.entity?.id;
  const paymentId = payment?.id;

  if ((event === "payment.captured" || event === "order.paid") && orderId && paymentId) {
    const res = await activatePaidOrder({
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
    });
    if (!res.ok) {
      return NextResponse.json({ error: res.error ?? "Activation error." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, event, activated: !res.alreadyPaid });
  }

  if (event === "payment.failed" && orderId) {
    const admin = createAdminClient();
    await admin
      .from("payment_orders")
      .update({ status: "failed" })
      .eq("razorpay_order_id", orderId)
      .eq("status", "created");
    return NextResponse.json({ ok: true, event });
  }

  return NextResponse.json({ ok: true, ignored: event });
}
