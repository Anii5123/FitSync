export function getAiDailyLimit(): number {
  const parsed = Number.parseInt(process.env.AI_DAILY_USER_LIMIT ?? "15", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 15;
  return Math.min(200, parsed);
}

export interface QuotaCheckResult {
  allowed: boolean;
  used: number;
  limit: number;
  remaining: number;
  message?: string;
}

export function evaluateDailyQuota(used: number, limit: number): QuotaCheckResult {
  const safeUsed = Math.max(0, used);
  const safeLimit = Math.max(1, limit);
  const remaining = Math.max(0, safeLimit - safeUsed);

  if (safeUsed >= safeLimit) {
    return {
      allowed: false,
      used: safeUsed,
      limit: safeLimit,
      remaining: 0,
      message: `Daily AI limit reached (${safeLimit}/${safeLimit}). Manual logging & rule-based Coach still work normally!`,
    };
  }

  return {
    allowed: true,
    used: safeUsed,
    limit: safeLimit,
    remaining,
  };
}
