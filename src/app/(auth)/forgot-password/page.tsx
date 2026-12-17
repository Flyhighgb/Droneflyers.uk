"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft } from "lucide-react";
import { requestPasswordReset } from "../actions";
import { Field, Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import type { FormState } from "@/lib/validation/auth";

export default function ForgotPasswordPage() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  return (
    <>
      <title>Reset your password · DroneFlyers FlightDesk</title>
      <Link href="/login" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Back to log in
      </Link>
      <h1 className="mt-6 text-[26px] font-semibold tracking-[-0.02em]">Reset your password</h1>
      <p className="mt-2 text-[14px] text-muted">Enter your email and we&apos;ll send you a secure link to choose a new password.</p>
      <form action={action} className="mt-8 space-y-4" noValidate>
        {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
        {state.ok && <FormMessage tone="success">{state.message}</FormMessage>}
        <Field label="Email" htmlFor="email" error={state.fieldErrors?.email}>
          <Input id="email" name="email" type="email" autoComplete="email" required aria-invalid={!!state.fieldErrors?.email} />
        </Field>
        <SubmitButton className="w-full" size="lg" pendingText="Sending…">
          Send reset link
        </SubmitButton>
      </form>
    </>
  );
}
