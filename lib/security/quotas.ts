export type UserPlan = 'free' | 'starter' | 'agency' | 'scale';

export const PLAN_MONTHLY_LIMITS: Record<UserPlan, number> = {
  free: 3,
  starter: 20,
  agency: 75,
  scale: 250,
};

export interface QuotaCheckInput {
  plan: UserPlan;
  monthlyGenerationsUsed: number;
  quotaResetAt: Date | string;
  now?: Date;
}

export interface QuotaCheckResult {
  allowed: boolean;
  needsReset: boolean;
  effectiveUsed: number;
  limit: number;
  remaining: number;
  nextResetAt: Date;
}

export function getNextMonthResetDate(from: Date = new Date()): Date {
  const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return next;
}

/**
 * Evaluates whether a user has remaining generation quota for the current billing month,
 * automatically rolling over `monthlyGenerationsUsed` if `now >= quotaResetAt`.
 */
export function evaluateQuota(input: QuotaCheckInput): QuotaCheckResult {
  const now = input.now ?? new Date();
  const limit = PLAN_MONTHLY_LIMITS[input.plan] ?? PLAN_MONTHLY_LIMITS.free;
  const resetDate =
    input.quotaResetAt instanceof Date ? input.quotaResetAt : new Date(input.quotaResetAt);

  const isExpired = Number.isNaN(resetDate.getTime()) || now.getTime() >= resetDate.getTime();
  const effectiveUsed = isExpired ? 0 : Math.max(0, input.monthlyGenerationsUsed || 0);
  const nextResetAt = isExpired ? getNextMonthResetDate(now) : resetDate;
  const remaining = Math.max(0, limit - effectiveUsed);

  return {
    allowed: effectiveUsed < limit,
    needsReset: isExpired,
    effectiveUsed,
    limit,
    remaining,
    nextResetAt,
  };
}
