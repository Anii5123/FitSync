import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { BILLING_PLANS, computePeriodEndIso, isValidPaidPlanTier } from "./plans";
import { verifyPaymentSignature, verifyWebhookSignature } from "./razorpay";

describe("Razorpay billing helpers", () => {
  it("resolves server-trusted plan amounts in paise", () => {
    expect(isValidPaidPlanTier("starter")).toBe(true);
    expect(isValidPaidPlanTier("pro")).toBe(true);
    expect(isValidPaidPlanTier("free")).toBe(false);
    expect(BILLING_PLANS.starter.amountPaise).toBe(249900);
    expect(BILLING_PLANS.pro.seatLimit).toBe(250);
    expect(computePeriodEndIso(30, new Date("2026-12-01T00:00:00Z"))).toBe(
      "2026-12-31T00:00:00.000Z"
    );
  });

  it("verifies checkout payment HMAC-SHA256 signatures and rejects tampering", () => {
    const secret = "test_rzp_secret_123";
    const orderId = "order_ABC123";
    const paymentId = "pay_XYZ789";
    const sig = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");

    expect(verifyPaymentSignature({ orderId, paymentId, signature: sig, secret })).toBe(true);
    expect(
      verifyPaymentSignature({ orderId, paymentId: "pay_TAMPER", signature: sig, secret })
    ).toBe(false);
    expect(verifyPaymentSignature({ orderId, paymentId, signature: "bad", secret })).toBe(false);
  });

  it("verifies webhook HMAC-SHA256 signatures against raw body", () => {
    const webhookSecret = "whsec_test_999";
    const rawBody = JSON.stringify({ event: "payment.captured", id: "evt_1" });
    const sig = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");

    expect(verifyWebhookSignature({ rawBody, signature: sig, webhookSecret })).toBe(true);
    expect(verifyWebhookSignature({ rawBody: rawBody + " ", signature: sig, webhookSecret })).toBe(
      false
    );
  });
});
