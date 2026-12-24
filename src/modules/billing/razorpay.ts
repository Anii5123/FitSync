import { createHmac, timingSafeEqual } from "node:crypto";

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
  );
}

export function getRazorpayPublicKeyId(): string | null {
  return process.env.RAZORPAY_KEY_ID?.trim() || null;
}

function safeHexEqual(expectedHex: string, receivedHex: string): boolean {
  if (!expectedHex || !receivedHex) return false;
  const a = Buffer.from(expectedHex, "utf8");
  const b = Buffer.from(receivedHex, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Verifies Razorpay Checkout signature: HMAC-SHA256(order_id|payment_id, key_secret).
 */
export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  const expected = createHmac("sha256", params.secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  return safeHexEqual(expected, params.signature.trim());
}

/**
 * Verifies Razorpay Webhook signature: HMAC-SHA256(rawBody, webhook_secret).
 */
export function verifyWebhookSignature(params: {
  rawBody: string;
  signature: string;
  webhookSecret: string;
}): boolean {
  const expected = createHmac("sha256", params.webhookSecret)
    .update(params.rawBody)
    .digest("hex");
  return safeHexEqual(expected, params.signature.trim());
}

export interface RazorpayOrderResponse {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

/**
 * Creates a Razorpay Order using the official REST API (zero SDK dependency).
 */
export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency?: "INR";
  receipt: string;
  notes?: Record<string, string>;
}): Promise<RazorpayOrderResponse> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new Error("Razorpay keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured.");
  }

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${authHeader}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        amount: params.amountPaise,
        currency: params.currency ?? "INR",
        receipt: params.receipt.slice(0, 40),
        notes: params.notes ?? {},
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Razorpay order failed (${res.status}): ${errText.slice(0, 160)}`);
    }

    return (await res.json()) as RazorpayOrderResponse;
  } finally {
    clearTimeout(timer);
  }
}
