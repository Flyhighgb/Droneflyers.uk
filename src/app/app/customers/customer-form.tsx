"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveCustomer } from "./actions";
import { Field, Input, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import type { FormState } from "@/lib/validation/auth";

export type CustomerFormValues = {
  id?: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  address_line1: string;
  address_line2: string;
  town: string;
  postcode: string;
  notes: string;
};

export function CustomerForm({ initial, next }: { initial: CustomerFormValues; next?: "job" }) {
  const [state, action] = useActionState<FormState, FormData>(saveCustomer, {});
  const v = (k: keyof CustomerFormValues) => (state.values && k in state.values ? state.values[k] : String(initial[k] ?? ""));
  const e = (k: string) => state.fieldErrors?.[k];
  return (
    <form action={action} noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {next && <input type="hidden" name="next" value={next} />}
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}
      <FormSection title="Customer" description="Who you're working for.">
        <Field label="Contact name" htmlFor="name" error={e("name")}>
          <Input id="name" name="name" defaultValue={v("name")} autoComplete="off" required />
        </Field>
        <Field label="Company" htmlFor="company" error={e("company")}>
          <Input id="company" name="company" defaultValue={v("company")} autoComplete="off" />
        </Field>
        <Field label="Email" htmlFor="email" error={e("email")}>
          <Input id="email" name="email" type="email" defaultValue={v("email")} autoComplete="off" />
        </Field>
        <Field label="Phone" htmlFor="phone" error={e("phone")}>
          <Input id="phone" name="phone" type="tel" defaultValue={v("phone")} autoComplete="off" />
        </Field>
      </FormSection>
      <FormSection title="Address" description="Billing or main address. Job sites are recorded on each job.">
        <Field label="Address line 1" htmlFor="address_line1" error={e("address_line1")} className="sm:col-span-2">
          <Input id="address_line1" name="address_line1" defaultValue={v("address_line1")} autoComplete="off" />
        </Field>
        <Field label="Address line 2" htmlFor="address_line2" error={e("address_line2")} className="sm:col-span-2">
          <Input id="address_line2" name="address_line2" defaultValue={v("address_line2")} autoComplete="off" />
        </Field>
        <Field label="Town or city" htmlFor="town" error={e("town")}>
          <Input id="town" name="town" defaultValue={v("town")} autoComplete="off" />
        </Field>
        <Field label="Postcode" htmlFor="postcode" error={e("postcode")}>
          <Input id="postcode" name="postcode" defaultValue={v("postcode")} autoComplete="off" />
        </Field>
      </FormSection>
      <FormSection title="Notes" description="Preferences, access arrangements, anything worth remembering.">
        <Field label="Notes" htmlFor="notes" error={e("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={4} defaultValue={v("notes")} />
        </Field>
      </FormSection>
      <div className="sticky bottom-0 -mx-5 mt-2 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href={initial.id ? `/app/customers/${initial.id}` : next ? "/app/jobs/new" : "/app/customers"}>Cancel</Link>
        </Button>
        <SubmitButton pendingText="Saving…">{initial.id ? "Save changes" : next ? "Add customer and continue" : "Add customer"}</SubmitButton>
      </div>
    </form>
  );
}
