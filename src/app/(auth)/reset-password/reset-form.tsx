"use client";

import { useActionState } from "react";
import { updatePassword } from "../actions";
import { Field, Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import type { FormState } from "@/lib/validation/auth";

export function ResetForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <form action={action} className="mt-8 space-y-4" noValidate>
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      <Field label="New password" htmlFor="password" hint="At least 10 characters, with a letter and a number." error={state.fieldErrors?.password}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required aria-invalid={!!state.fieldErrors?.password} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={state.fieldErrors?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required aria-invalid={!!state.fieldErrors?.confirm} />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingText="Saving…">
        Update password
      </SubmitButton>
    </form>
  );
}
