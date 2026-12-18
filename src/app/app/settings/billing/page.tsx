import Link from "next/link";
import type { Metadata } from "next";
import { Check, CreditCard, ExternalLink } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { createClient } from "@/lib/supabase/server";
import { BETA_ALL_FEATURES_FREE, PLANS, formatPrice, getPlan } from "@/lib/plans";
import { billingMissing } from "@/lib/billing/prices";
import { formatUkTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { openBillingPortal, startCheckout } from "./actions";

export const metadata: Metadata = { title: "Plan and billing" };

const ERRORS: Record<string, string> = {
  demo: "Billing isn't available in the demo workspace.",
  "no-workspace": "Your workspace isn't set up yet.",
  "not-admin": "Only the workspace owner or an admin can change the plan.",
  "not-configured": "Online payments aren't switched on yet. Please try again later.",
  plan: "Choose one of the plans below.",
  "has-subscription": "You already have a paid plan. Use Manage billing to change or cancel it.",
  "no-customer": "There's no billing account for this workspace yet. Choose a plan first.",
  stripe: "We couldn't reach the payment provider. Nothing was charged. Please try again.",
  rate: "Too many attempts. Please wait a few minutes and try again.",
};

const STATUS: Record<string, { label: string; tone: "ok" | "caution" | "danger" | "neutral" }> = {
  active: { label: "Active", tone: "ok" },
  trialing: { label: "Trial", tone: "ok" },
  past_due: { label: "Payment failed", tone: "caution" },
  unpaid: { label: "Unpaid", tone: "danger" },
  canceled: { label: "Cancelled", tone: "neutral" },
  incomplete: { label: "Incomplete", tone: "caution" },
  incomplete_expired: { label: "Expired", tone: "neutral" },
  paused: { label: "Paused", tone: "neutral" },
};

export default async function BillingPage({ searchParams }: PageProps<"/app/settings/billing">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const supabase = demo ? null : await createClient();
  const { data: sub } = supabase && ws.organisation
    ? await supabase.from("subscriptions").select("tier, status, billing_interval, current_period_end, cancel_at_period_end, stripe_customer_id, stripe_subscription_id, complimentary").eq("organisation_id", ws.organisation.id).maybeSingle()
    : { data: null };

  const plan = getPlan(ws.tier);
  const configured = !demo && billingMissing().length === 0;
  const canManage = !demo && ["owner", "admin"].includes(ws.organisation?.role ?? "");
  const hasPaid = Boolean(sub?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(sub.status));
  const wanted = typeof sp.plan === "string" ? sp.plan : null;
  const wantedInterval = sp.interval === "year" ? "year" : "month";
  const error = typeof sp.error === "string" ? (ERRORS[sp.error] ?? "Something went wrong. Please try again.") : null;
  const status = sub ? STATUS[sub.status] : null;
  const disabledReason = demo
    ? "You're in the demo workspace, so plans can't be bought here."
    : !configured
      ? "Online payments aren't switched on in this environment yet. Your current plan keeps working."
      : !canManage
        ? "Only the workspace owner or an admin can change the plan."
        : null;

  return (
    <PageBody className="max-w-5xl">
      <PageHeader
        eyebrow={<Link href="/app/settings" className="hover:text-ink">Settings</Link>}
        title="Plan and billing"
        description={BETA_ALL_FEATURES_FREE ? "FlightDesk is free while it's in beta." : "Choose a plan, change it or cancel at any time. Payments are handled by Stripe; FlightDesk never sees your card details."}
      />
      <div className="mt-6 space-y-4">
        {error && <FormMessage tone="error">{error}</FormMessage>}
        {sp.checkout === "success" && (
          <FormMessage tone="success">
            Thanks. Your payment went through. Your plan changes as soon as Stripe confirms it, usually within a few seconds. <Link href="/app/settings/billing" className="underline">Refresh</Link>
          </FormMessage>
        )}
        {sp.checkout === "cancelled" && <FormMessage tone="info">Checkout was cancelled. Nothing was charged.</FormMessage>}
        {disabledReason && !BETA_ALL_FEATURES_FREE && <FormMessage tone="info">{disabledReason}</FormMessage>}

        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-[15px]">Current plan</CardTitle>
              <CardDescription>{ws.organisation?.name ?? "Your workspace"}</CardDescription>
            </div>
            <div className="flex gap-2">
              <Badge tone="brand">{BETA_ALL_FEATURES_FREE && !hasPaid ? "Free beta" : plan.name}</Badge>
              {status && ws.tier !== "free" && <Badge tone={status.tone}>{status.label}</Badge>}
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="space-y-1.5 text-[13.5px] text-muted">
                <p className="text-[24px] font-semibold tabular-nums text-ink">
                  {BETA_ALL_FEATURES_FREE && !hasPaid ? "£0" : formatPrice(sub?.billing_interval === "year" ? plan.annual : plan.monthly)}
                  <span className="ml-1 text-[13px] font-normal text-muted">{BETA_ALL_FEATURES_FREE && !hasPaid ? "during the beta" : plan.monthly ? (sub?.billing_interval === "year" ? "/ year" : "/ month") : "forever"}</span>
                </p>
                {sub?.complimentary && <p>This plan was granted by DroneFlyers and isn&apos;t billed.</p>}
                {hasPaid && sub?.current_period_end && (
                  <p>
                    {sub.cancel_at_period_end ? "Ends on " : "Renews on "}
                    <span className="text-ink-2">{formatUkTime(sub.current_period_end, { day: "numeric", month: "long", year: "numeric" })}</span>
                    {sub.cancel_at_period_end ? ". You keep your features until then." : "."}
                  </p>
                )}
                {sub?.status === "past_due" && <p className="text-caution">Your last payment failed. Update your payment method in Manage billing to keep your plan.</p>}
              </div>
              {sub?.stripe_customer_id && canManage && configured && (
                <form action={openBillingPortal}>
                  <SubmitButton variant="secondary" pendingText="Opening…">
                    <CreditCard /> Manage billing <ExternalLink className="opacity-60" />
                  </SubmitButton>
                </form>
              )}
            </div>
          </CardContent>
        </Card>

        {BETA_ALL_FEATURES_FREE && !hasPaid ? (
          <FormMessage tone="info">
            FlightDesk is in free beta, so every feature is unlocked for you at no cost. Paid plans are coming later. We&apos;ll tell you well in advance, and nothing will be charged unless you choose a plan.
          </FormMessage>
        ) : hasPaid ? (
          <FormMessage tone="info">To switch plan, change billing interval, update your card, download invoices or cancel, use Manage billing above.</FormMessage>
        ) : (
          <section aria-labelledby="choose-plan">
            <h2 id="choose-plan" className="mb-3 mt-8 text-[15px] font-semibold">Choose a plan</h2>
            <div className="grid gap-4 md:grid-cols-3 [&>*]:min-w-0">
              {PLANS.filter((p) => p.tier !== "free").map((p) => {
                const current = p.tier === ws.tier;
                const picked = wanted === p.tier;
                return (
                  <Card key={p.tier} className={cn("flex flex-col", picked && "border-brand/60 ring-1 ring-brand/40")}>
                    <CardHeader>
                      <div>
                        <CardTitle className="text-[15px]">{p.name}</CardTitle>
                        <CardDescription>{p.audience}</CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col pt-4">
                      <p className="text-[22px] font-semibold tabular-nums">
                        {formatPrice(p.monthly)}
                        <span className="ml-1 text-[13px] font-normal text-muted">/ month</span>
                      </p>
                      <p className="text-[12.5px] text-muted">or {formatPrice(p.annual)} a year (two months free)</p>
                      <ul className="mt-4 flex-1 space-y-1.5 text-[13px] text-ink-2">
                        {p.features.slice(0, 5).map((f) => (
                          <li key={f} className="flex gap-2">
                            <Check className="mt-0.5 size-3.5 shrink-0 text-ok" aria-hidden /> {f}
                          </li>
                        ))}
                      </ul>
                      {current && sub?.complimentary ? (
                        <p className="mt-5 text-[13px] text-muted">Your current plan.</p>
                      ) : (
                        <div className="mt-5 grid grid-cols-2 gap-2">
                          {(["month", "year"] as const).map((interval) => (
                            <form key={interval} action={startCheckout}>
                              <input type="hidden" name="tier" value={p.tier} />
                              <input type="hidden" name="interval" value={interval} />
                              <SubmitButton
                                className="w-full"
                                size="sm"
                                variant={picked && wantedInterval === interval ? "primary" : "secondary"}
                                disabled={Boolean(disabledReason)}
                                pendingText="Redirecting…"
                                aria-label={`Choose ${p.name}, ${interval === "month" ? "monthly" : "annual"} billing`}
                              >
                                {interval === "month" ? "Monthly" : "Annual"}
                              </SubmitButton>
                            </form>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        )}

        <div className="rounded-lg border border-line bg-surface-2/60 px-3.5 py-3 text-[12.5px] leading-relaxed text-muted">
          {BETA_ALL_FEATURES_FREE ? (
            <p>During the beta you can use everything for free. When paid plans launch you&apos;ll be able to stay on Free Flyer or choose a paid plan. Your records are never deleted either way.</p>
          ) : (
          <p>Paid plans renew automatically until you cancel. If you cancel, you keep your plan until the end of the period you paid for. When a plan ends nothing is deleted: your records stay readable, and you can&apos;t add new items in modules your plan no longer includes.</p>
          )}
          <p className="mt-2">
            Questions about billing? Email <a className="text-[#8fb3ff] hover:text-cyan" href="mailto:support@droneflyers.uk">support@droneflyers.uk</a>. See our <Link className="text-[#8fb3ff] hover:text-cyan" href="/legal/terms">terms</Link>.
          </p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/app/settings">Back to settings</Link>
        </Button>
      </div>
    </PageBody>
  );
}
