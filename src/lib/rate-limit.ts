import "server-only";

/**
 * Small in-memory fixed-window rate limiter for auth and other abuse-prone
 * actions. Per server instance only: good enough as a first line of defence
 * alongside Supabase Auth's own rate limits. Replace with a shared store
 * (e.g. Upstash Redis) before running multiple instances in production.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true as const };
  }
  if (bucket.count >= limit) return { ok: false as const, retryAfterMs: bucket.resetAt - now };
  bucket.count += 1;
  if (buckets.size > 10_000) {
    for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
  }
  return { ok: true as const };
}
