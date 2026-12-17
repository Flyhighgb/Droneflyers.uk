"use client";

import { useActionState } from "react";
import { resendVerification } from "../actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import type { FormState } from "@/lib/validation/auth";

export function ResendForm({ email }: { email: string }) {
  const [state, action] = useActionState<FormState, FormData>(resendVerification, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="email" value={email} />
      {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
      {state.ok && <FormMessage tone="success">{state.message}</FormMessage>}
      <SubmitButton variant="secondary" className="w-full" pendingText="Sending…" disabled={!email}>
        Resend verification email
      </SubmitButton>
    </form>
  );
}
