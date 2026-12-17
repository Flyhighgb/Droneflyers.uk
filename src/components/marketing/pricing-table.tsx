"use client";

import Link from "next/link";
import { useState } from "react";
import { Check } from "lucide-react";
import { PLANS, formatPrice } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PricingTable() {
  const [interval, setInterval] = useState<"month" | "year">("month");

  return (
    <div>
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

      <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan) => {
          const price = interval === "month" ? plan.monthly : plan.annual;
          return (
            <div
              key={plan.tier}
              className={cn(
                "relative flex flex-col rounded-2xl border p-6",
                plan.highlight ? "border-brand/50 bg-gradient-to-b from-brand/[0.09] to-surface shadow-glow" : "border-line bg-surface shadow-card",
              )}
            >
              {plan.highlight && (
                <span className="absolute -top-2.5 left-6 rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-medium text-white">Most popular</span>
              )}
              <p className="text-[15px] font-semibold text-ink">{plan.name}</p>
              <p className="mt-1.5 min-h-10 text-[13px] leading-relaxed text-muted">{plan.audience}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="text-[34px] font-semibold tracking-tight tabular-nums">{formatPrice(price)}</span>
                <span className="text-[13px] text-muted">{plan.monthly === 0 ? "forever" : interval === "month" ? "/ month" : "/ year"}</span>
              </p>
              <Button asChild variant={plan.highlight ? "primary" : "secondary"} className="mt-5 w-full">
                <Link href={plan.tier === "free" ? "/signup" : `/signup?plan=${plan.tier}&interval=${interval}`}>
                  {plan.tier === "free" ? "Start for free" : `Choose ${plan.short}`}
                </Link>
              </Button>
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
        Introductory prices in GBP. Paid plans open soon; every account starts on Free Flyer and can upgrade later.
      </p>
    </div>
  );
}
