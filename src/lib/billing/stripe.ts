import "server-only";
import Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPlan } from "@/lib/plans";
import { mapStripeStatus, planForPrice } from "./prices";

let client: Stripe | null = null;

/**
 * Server-only Stripe client, or null when billing isn't configured.
 * STRIPE_API_BASE points the SDK at stripe-mock (open source) for local tests.
 */
export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!client) {
    const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
    client = new Stripe(key, {
      appInfo: { name: "DroneFlyers FlightDesk" },
      maxNetworkRetries: 2,
      ...(base ? { host: base.hostname, port: base.port || (base.protocol === "https:" ? 443 : 80), protocol: base.protocol.replace(":", "") as "http" | "https" } : {}),
    });
  }
  return client;
}

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

async function notifyOwners(db: Admin, organisationId: string, title: string, body: string, dedupe: string) {
  const { data: owners } = await db.from("memberships").select("user_id").eq("organisation_id", organisationId).in("role", ["owner", "admin"]);
  if (!owners?.length) return;
  await db.from("notifications").upsert(
    owners.map((o) => ({ user_id: o.user_id, organisation_id: organisationId, kind: "subscription" as const, title, body, href: "/app/settings/billing", dedupe_key: dedupe })),
    { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
  );
}

/**
 * Writes a Stripe subscription onto the organisation's subscriptions row.
 * The organisation comes from subscription metadata set at checkout, falling
 * back to the stored Stripe customer id.
 */
export async function syncSubscription(db: Admin, sub: Stripe.Subscription, eventId: string, deleted = false) {
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  let organisationId = sub.metadata?.organisation_id || null;
  if (!organisationId) {
    const { data } = await db.from("subscriptions").select("organisation_id").eq("stripe_customer_id", customerId).maybeSingle();
    organisationId = data?.organisation_id ?? null;
  }
  if (!organisationId) return { ok: false as const, error: `No organisation for Stripe customer ${customerId}` };

  const { data: current } = await db.from("subscriptions").select("tier, status, stripe_subscription_id").eq("organisation_id", organisationId).maybeSingle();
  // An older subscription's events must not overwrite a newer one.
  if (current?.stripe_subscription_id && current.stripe_subscription_id !== sub.id && ["active", "trialing", "past_due"].includes(current.status)) {
    if (deleted || !["active", "trialing", "past_due"].includes(sub.status)) return { ok: true as const, skipped: true };
  }

  if (deleted || ["canceled", "incomplete_expired"].includes(sub.status)) {
    const { error } = await db
      .from("subscriptions")
      .update({ tier: "free", status: "active", billing_interval: null, stripe_subscription_id: null, stripe_price_id: null, current_period_end: null, cancel_at_period_end: false, complimentary: false })
      .eq("organisation_id", organisationId);
    if (error) return { ok: false as const, error: error.message };
    if (current?.tier && current.tier !== "free") await notifyOwners(db, organisationId, "Your paid plan has ended", "Your workspace is now on Free Flyer. Your records are kept and stay readable.", `sub-ended:${sub.id}`);
    return { ok: true as const };
  }

  const item = sub.items.data[0];
  const priceId = item?.price?.id;
  const plan = priceId ? planForPrice(priceId) : null;
  if (!plan) return { ok: false as const, error: `Unknown Stripe price ${priceId ?? "(none)"}; set the STRIPE_PRICE_* variables.` };

  const status = mapStripeStatus(sub.status);
  const { error } = await db
    .from("subscriptions")
    .update({
      tier: plan.tier,
      status,
      billing_interval: plan.interval,
      stripe_customer_id: customerId,
      stripe_subscription_id: sub.id,
      stripe_price_id: priceId,
      current_period_end: item?.current_period_end ? new Date(item.current_period_end * 1000).toISOString() : null,
      cancel_at_period_end: Boolean(sub.cancel_at_period_end || sub.cancel_at),
      complimentary: false,
    })
    .eq("organisation_id", organisationId);
  if (error) return { ok: false as const, error: error.message };

  if (current?.tier !== plan.tier && ["active", "trialing"].includes(status))
    await notifyOwners(db, organisationId, `You're on ${getPlan(plan.tier).name}`, "Your plan change is active. Thanks for supporting FlightDesk.", `sub-tier:${sub.id}:${plan.tier}`);
  if (status === "past_due" && current?.status !== "past_due")
    await notifyOwners(db, organisationId, "Payment failed", "We couldn't take your last payment. Update your payment method to keep your plan.", `sub-pastdue:${eventId}`);
  return { ok: true as const };
}
