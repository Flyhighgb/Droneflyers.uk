import { parseIntervalMs } from "@/lib/time";

export type Health = "not_configured" | "never_run" | "healthy" | "stale" | "failing";

export function integrationHealth(row: { configured: boolean; last_success_at: string | null; last_error_at: string | null; stale_after: string }, now: number): Health {
  if (!row.configured) return "not_configured";
  const ok = row.last_success_at ? Date.parse(row.last_success_at) : null;
  const err = row.last_error_at ? Date.parse(row.last_error_at) : null;
  if (err && (!ok || err > ok)) return "failing";
  if (!ok) return "never_run";
  const stale = parseIntervalMs(row.stale_after);
  return stale != null && now - ok > stale ? "stale" : "healthy";
}

/** Rough monthly recurring revenue from list prices. Stripe is the source of truth. */
export function estimatedMrr(subs: { tier: string; billing_interval: string | null }[], prices: Record<string, { monthly: number; annual: number }>) {
  return subs.reduce((sum, s) => {
    const p = prices[s.tier];
    if (!p) return sum;
    return sum + (s.billing_interval === "year" ? p.annual / 12 : p.monthly);
  }, 0);
}
