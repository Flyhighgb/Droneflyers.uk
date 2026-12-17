"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUp } from "../actions";
import { Field, FieldError, Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/validation/auth";

export function SignupForm({ defaultPilotType, next }: { defaultPilotType: "recreational" | "professional"; next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  const pilotType = state.values?.pilotType ?? defaultPilotType;
  return (
    <form action={action} className="space-y-4" noValidate>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {next && <input type="hidden" name="next" value={next} />}
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">I fly drones</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { v: "recreational", t: "For fun", d: "Recreational pilot" },
            { v: "professional", t: "For work", d: "Commercial operator" },
          ].map((o) => (
            <label
              key={o.v}
              className={cn(
                "cursor-pointer rounded-lg border border-line-strong bg-surface-2 px-3 py-2.5 transition-colors has-[:checked]:border-brand/60 has-[:checked]:bg-brand-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand",
              )}
            >
              <input type="radio" name="pilotType" value={o.v} defaultChecked={pilotType === o.v} className="sr-only" />
              <span className="block text-[13.5px] font-medium">{o.t}</span>
              <span className="block text-[12px] text-muted">{o.d}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Full name" htmlFor="fullName" error={state.fieldErrors?.fullName}>
        <Input id="fullName" name="fullName" autoComplete="name" required defaultValue={state.values?.fullName} aria-invalid={!!state.fieldErrors?.fullName} aria-describedby="fullName-error" />
      </Field>
      <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.values?.email} aria-invalid={!!state.fieldErrors?.email} aria-describedby="email-error" />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 10 characters, with a letter and a number." error={state.fieldErrors?.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!state.fieldErrors?.password} aria-describedby="password-error" />
      </Field>
      <div>
        <label className="flex items-start gap-2.5 text-[13px] leading-relaxed text-muted">
          <input type="checkbox" name="terms" className="mt-0.5 size-4 rounded border-line-strong accent-[var(--color-brand)]" />
          <span>
            I agree to the{" "}
            <Link href="/legal/terms" className="text-ink-2 underline underline-offset-2">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/legal/privacy" className="text-ink-2 underline underline-offset-2">
              privacy notice
            </Link>
            , and understand FlightDesk does not grant permission to fly.
          </span>
        </label>
        <FieldError message={state.fieldErrors?.terms} />
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Creating account…">
        Create free account
      </SubmitButton>
    </form>
  );
}
