"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { BETA_ALL_FEATURES_FREE, PLANS, formatPrice } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PricingTable() {
  const [interval, setInterval] = useState<"month" | "year">("month");

  return (
    <div>
      {BETA_ALL_FEATURES_FREE && (
        <div className="mx-auto mb-8 max-w-2xl rounded-2xl border border-cyan/30 bg-cyan/[0.06] px-5 py-4 text-center">
          <p className="text-[15px] font-semibold text-ink">Free while we&apos;re in beta</p>
          <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
            Every feature is free during the beta, including the ones in the plans below. Paid plans are coming soon, and we&apos;ll give plenty of notice before they launch.
          </p>
          <Button asChild className="mt-4">
            <Link href="/signup">Join the free beta</Link>
          </Button>
        </div>
      )}
      {!BETA_ALL_FEATURES_FREE && (
      <div className="flex justify-center">
        <div role="radiogroup" aria-label="Billing interval" className="inline-flex rounded-full border border-line-strong bg-surface p-1 text-[13px]">
          {(["month", "year"] as const).map((i) => (
            <button
              key={i}
              role="radio"
              aria-checked={interval === i}
              onClick={() => setInterval(i)}
              className={cn("rounded-full px-4 py-1.5 transition-colors", interval === i ? "bg-surface-3 text-ink shadow-card" : "text-muted hover:text-ink")}
            >
              {i === "month" ? "Monthly" : "Annual"}
              {i === "year" && <span className="ml-1.5 text-[11.5px] text-cyan">2 months free</span>}
            </button>
          ))}
        </div>
      </div>
      )}

      <div className={cn(!BETA_ALL_FEATURES_FREE && "mt-10", "grid gap-4 md:grid-cols-2 xl:grid-cols-4")}>
        {PLANS.map((plan) => {
          const price = interval === "month" ? plan.monthly : plan.annual;
          const soon = BETA_ALL_FEATURES_FREE && plan.tier !== "free";
          return (
            <div
              key={plan.tier}
              className={cn(
                "relative flex flex-col rounded-2xl border p-6",
                plan.highlight ? "border-brand/50 bg-gradient-to-b from-brand/[0.09] to-surface shadow-glow" : "border-line bg-surface shadow-card",
              )}
            >
              {soon && (
                <span className="absolute -top-2.5 left-6 rounded-full border border-line-strong bg-surface-3 px-2.5 py-0.5 text-[11px] font-medium text-ink-2">Coming soon</span>
              )}
              {plan.highlight && !soon && (
                <span className="absolute -top-2.5 left-6 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-medium text-white">Most popular</span>
              )}
              <p className="text-[15px] font-semibold text-ink">{plan.name}</p>
              <p className="mt-1.5 min-h-10 text-[13px] leading-relaxed text-muted">{plan.audience}</p>
              {soon ? (
                <>
                  <p className="mt-5 flex items-baseline gap-1">
                    <span className="text-[34px] font-semibold tracking-tight">Soon</span>
                  </p>
                  <p className="mt-5 rounded-lg border border-line px-3 py-2 text-center text-[13px] text-muted">Included free during the beta</p>
                </>
              ) : (
                <>
                  <p className="mt-5 flex items-baseline gap-1">
                    <span className="text-[34px] font-semibold tracking-tight tabular-nums">{formatPrice(price)}</span>
                    <span className="text-[13px] text-muted">{plan.monthly === 0 ? "forever" : interval === "month" ? "/ month" : "/ year"}</span>
                  </p>
                  <Button asChild variant={plan.highlight ? "primary" : "secondary"} className="mt-5 w-full">
                    <Link href={plan.tier === "free" ? "/signup" : `/signup?plan=${plan.tier}&interval=${interval}`}>
                      {plan.tier === "free" ? "Start for free" : `Choose ${plan.short}`}
                    </Link>
                  </Button>
                </>
              )}
              <ul className="mt-6 space-y-2.5 border-t border-line pt-5">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2.5 text-[13.5px] text-ink-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-cyan" />
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-[12.5px] text-subtle">
        {BETA_ALL_FEATURES_FREE
          ? "Plans and prices are still being finalised. Nothing is charged during the beta."
          : "Prices in GBP. Every account starts on Free Flyer and can upgrade later."}
      </p>
    </div>
  );
}
