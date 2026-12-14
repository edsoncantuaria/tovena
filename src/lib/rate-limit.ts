export interface RateLimitRule {
  maxRequests: number;
  windowMs: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export class MemoryRateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  check(
    key: string,
    rule: RateLimitRule,
    now = Date.now(),
  ): { allowed: boolean; retryAfterSec: number } {
    const existing = this.buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + rule.windowMs });
      return { allowed: true, retryAfterSec: 0 };
    }
    if (existing.count >= rule.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      return { allowed: false, retryAfterSec };
    }
    existing.count += 1;
    return { allowed: true, retryAfterSec: 0 };
  }

  reset(): void {
    this.buckets.clear();
  }
}

export const defaultLimiter = new MemoryRateLimiter();

export const RATE_LIMITS = {
  auth: { maxRequests: 15, windowMs: 60_000 },
  widget: { maxRequests: 40, windowMs: 60_000 },
  webhook: { maxRequests: 120, windowMs: 60_000 },
} as const;
