import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { getStripe, syncSubscription } from "@/lib/billing/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Stripe webhook. The signature is verified against STRIPE_WEBHOOK_SECRET
 * before anything is read; plan changes are written only here, with the
 * service role. Processed event ids are stored so retries are ignored.
 */
export async function POST(request: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const db = createAdminClient();
  if (!stripe || !secret || !db) return NextResponse.json({ error: "Billing is not configured." }, { status: 503 });

  const signature = request.headers.get("stripe-signature");
  const payload = await request.text();
  let event: Stripe.Event;
  try {
    if (!signature) throw new Error("missing signature");
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  const { data: seen } = await db.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  let result: { ok: boolean; error?: string } = { ok: true };
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      const org = s.client_reference_id;
      const customer = typeof s.customer === "string" ? s.customer : s.customer?.id;
      if (org && customer) {
        const { error } = await db.from("subscriptions").update({ stripe_customer_id: customer }).eq("organisation_id", org).is("stripe_customer_id", null);
        if (error) result = { ok: false, error: error.message };
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      result = await syncSubscription(db, event.data.object, event.id);
      break;
    case "customer.subscription.deleted":
      result = await syncSubscription(db, event.data.object, event.id, true);
      break;
    default:
      break;
  }

  const now = new Date().toISOString();
  if (!result.ok) {
    await db.from("integration_status").update({ last_error_at: now, last_error: `Webhook ${event.type}: ${result.error}`.slice(0, 500), updated_at: now }).eq("key", "stripe");
    // 500 makes Stripe retry, which helps when the cause is temporary (e.g. the database).
    return NextResponse.json({ error: "Event could not be applied." }, { status: 500 });
  }
  await db.from("stripe_events").insert({ id: event.id, type: event.type });
  await db.from("integration_status").update({ configured: true, last_success_at: now, updated_at: now }).eq("key", "stripe");
  return NextResponse.json({ received: true });
}
