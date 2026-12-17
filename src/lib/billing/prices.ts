import type { PlanTier, SubscriptionStatus } from "@/lib/supabase/types";

/**
 * Maps Stripe Price IDs (from environment variables) to plan tiers. Prices
 * themselves live in Stripe; src/lib/plans.ts holds the display copy. Keep
 * the amounts in both places the same.
 */
export type PaidTier = Exclude<PlanTier, "free">;
export type BillingInterval = "month" | "year";

export const PAID_TIERS: PaidTier[] = ["pro", "professional", "teams"];
export const INTERVALS: BillingInterval[] = ["month", "year"];

export function priceEnvName(tier: PaidTier, interval: BillingInterval) {
  return `STRIPE_PRICE_${tier.toUpperCase()}_${interval === "month" ? "MONTHLY" : "ANNUAL"}`;
}

type Env = Record<string, string | undefined>;

export function priceIdFor(tier: PaidTier, interval: BillingInterval, env: Env = process.env) {
  return env[priceEnvName(tier, interval)]?.trim() || null;
}

export function planForPrice(priceId: string, env: Env = process.env): { tier: PaidTier; interval: BillingInterval } | null {
  for (const tier of PAID_TIERS) for (const interval of INTERVALS) if (priceIdFor(tier, interval, env) === priceId) return { tier, interval };
  return null;
}

/** What is missing before checkout can be offered. Webhook secret is needed so payments actually change the plan. */
export function billingMissing(env: Env = process.env) {
  const missing: string[] = [];
  if (!env.STRIPE_SECRET_KEY) missing.push("STRIPE_SECRET_KEY");
  if (!env.STRIPE_WEBHOOK_SECRET) missing.push("STRIPE_WEBHOOK_SECRET");
  if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SECRET_KEY");
  for (const t of PAID_TIERS) for (const i of INTERVALS) if (!priceIdFor(t, i, env)) missing.push(priceEnvName(t, i));
  return missing;
}

const STATUSES: SubscriptionStatus[] = ["active", "trialing", "past_due", "unpaid", "canceled", "incomplete", "incomplete_expired", "paused"];

export function mapStripeStatus(status: string): SubscriptionStatus {
  return (STATUSES as string[]).includes(status) ? (status as SubscriptionStatus) : "incomplete";
}

export function isPaidTier(v: unknown): v is PaidTier {
  return typeof v === "string" && (PAID_TIERS as string[]).includes(v);
}
