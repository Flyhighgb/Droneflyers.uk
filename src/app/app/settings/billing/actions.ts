"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getWorkspace } from "@/lib/workspace";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/billing/stripe";
import { billingMissing, isPaidTier, priceIdFor } from "@/lib/billing/prices";
import { rateLimit } from "@/lib/rate-limit";
import { siteConfig } from "@/lib/env";

const BILLING = "/app/settings/billing";

function fail(code: string): never {
  redirect(`${BILLING}?error=${code}`);
}

async function baseUrl() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return process.env.NEXT_PUBLIC_SITE_URL ? siteConfig.url : host ? `${proto}://${host}` : siteConfig.url;
}

/** Only owners and admins of a live workspace manage billing. */
async function billingContext() {
  const ws = await getWorkspace();
  if (ws.mode === "demo") fail("demo");
  if (!ws.organisation) fail("no-workspace");
  if (!["owner", "admin"].includes(ws.organisation.role)) fail("not-admin");
  if (billingMissing().length) fail("not-configured");
  const stripe = getStripe();
  const db = createAdminClient();
  if (!stripe || !db) fail("not-configured");
  if (!rateLimit(`billing:${ws.user.id}`, 10, 10 * 60_000).ok) fail("rate");
  const { data: sub } = await db.from("subscriptions").select("stripe_customer_id, stripe_subscription_id, status, complimentary").eq("organisation_id", ws.organisation.id).maybeSingle();
  return { ws, org: ws.organisation, stripe, db, sub };
}

export async function startCheckout(formData: FormData) {
  const tier = formData.get("tier");
  const interval = formData.get("interval") === "year" ? "year" : "month";
  if (!isPaidTier(tier)) fail("plan");
  const { ws, org, stripe, db, sub } = await billingContext();
  // An existing paid subscription is changed in the billing portal, so it is never charged twice.
  if (sub?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(sub.status)) fail("has-subscription");
  const price = priceIdFor(tier, interval);
  if (!price) fail("not-configured");

  let customer = sub?.stripe_customer_id ?? null;
  let url: string | null = null;
  try {
    if (!customer) {
      const c = await stripe.customers.create({ email: ws.user.email, name: ws.user.name, metadata: { organisation_id: org.id } });
      customer = c.id;
      await db.from("subscriptions").update({ stripe_customer_id: customer }).eq("organisation_id", org.id);
    }
    const base = await baseUrl();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: org.id,
      line_items: [{ price, quantity: 1 }],
      subscription_data: { metadata: { organisation_id: org.id } },
      metadata: { organisation_id: org.id },
      allow_promotion_codes: true,
      billing_address_collection: "auto",
      success_url: `${base}${BILLING}?checkout=success`,
      cancel_url: `${base}${BILLING}?checkout=cancelled`,
    });
    url = session.url;
  } catch (e) {
    console.error("Stripe checkout failed", e instanceof Error ? e.message : e);
  }
  if (!url) fail("stripe");
  redirect(url);
}

export async function openBillingPortal() {
  const { stripe, sub } = await billingContext();
  if (!sub?.stripe_customer_id) fail("no-customer");
  let url: string | null = null;
  try {
    const session = await stripe.billingPortal.sessions.create({ customer: sub.stripe_customer_id, return_url: `${await baseUrl()}${BILLING}` });
    url = session.url;
  } catch (e) {
    console.error("Stripe portal failed", e instanceof Error ? e.message : e);
  }
  if (!url) fail("stripe");
  redirect(url);
}
