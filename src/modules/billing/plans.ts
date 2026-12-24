export type PaidPlanTier = "starter" | "pro";

export interface BillingPlanSpec {
  tier: PaidPlanTier;
  name: string;
  priceInr: number;
  amountPaise: number;
  seatLimit: number;
  durationDays: number;
  summary: string;
}

/**
 * Server-trusted pricing catalog.
 * Checkout amounts are ALWAYS derived here — never trusted from client input.
 */
export const BILLING_PLANS: Record<PaidPlanTier, BillingPlanSpec> = {
  starter: {
    tier: "starter",
    name: "Gym Starter",
    priceInr: 2499,
    amountPaise: 249900,
    seatLimit: 50,
    durationDays: 30,
    summary: "Up to 50 active members · 30 days",
  },
  pro: {
    tier: "pro",
    name: "Gym Pro",
    priceInr: 5999,
    amountPaise: 599900,
    seatLimit: 250,
    durationDays: 30,
    summary: "Up to 250 active members · 30 days",
  },
};

export function isValidPaidPlanTier(value: string): value is PaidPlanTier {
  return value === "starter" || value === "pro";
}

export function computePeriodEndIso(durationDays = 30, base: Date = new Date()): string {
  const end = new Date(base.getTime());
  end.setUTCDate(end.getUTCDate() + durationDays);
  return end.toISOString();
}
