import Link from "next/link";
import type { Metadata } from "next";
import { SignupForm } from "./signup-form";
import { AuthUnavailable } from "@/components/app/auth-unavailable";
import { FormMessage } from "@/components/ui/form-message";
import { isSupabaseConfigured } from "@/lib/env";
import { BETA_ALL_FEATURES_FREE, getPlan } from "@/lib/plans";
import type { PlanTier } from "@/lib/supabase/types";

export const metadata: Metadata = { title: "Create your account" };

const PAID: PlanTier[] = ["pro", "professional", "teams"];

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const plan = !BETA_ALL_FEATURES_FREE && typeof sp.plan === "string" && PAID.includes(sp.plan as PlanTier) ? getPlan(sp.plan as PlanTier) : null;
  const interval = sp.interval === "year" ? "year" : "month";
  const next = plan ? `/app/settings/billing?plan=${plan.tier}&interval=${interval}` : undefined;
  return (
    <>
      <h1 className="text-[26px] font-semibold tracking-[-0.02em]">Create your account</h1>
      <p className="mt-2 text-[14px] text-muted">Start on Free Flyer. Upgrade whenever you&apos;re ready.</p>
      <div className="mt-8">
        {!isSupabaseConfigured() && <AuthUnavailable />}
        {plan && (
          <FormMessage tone="info" className="mb-5">
            You picked {plan.name}. Create your account first; we&apos;ll take you to checkout next.
          </FormMessage>
        )}
        <SignupForm defaultPilotType={plan && plan.tier !== "pro" ? "professional" : "recreational"} next={next} />
      </div>
      <p className="mt-8 text-center text-[13.5px] text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-[#8fb3ff] hover:text-cyan">
          Log in
        </Link>
      </p>
    </>
  );
}
