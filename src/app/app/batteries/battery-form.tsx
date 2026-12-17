"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveBattery } from "./actions";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import { CONDITIONS } from "@/lib/batteries";
import type { FormState } from "@/lib/validation/auth";

export type BatteryFormValues = {
  id?: string;
  label: string;
  drone_id: string;
  serial_number: string;
  capacity_mah: string;
  purchase_date: string;
  charge_cycles: string;
  condition: string;
  cycle_alert_at: string;
  next_check_on: string;
  notes: string;
};

export function BatteryForm({ initial, drones }: { initial: BatteryFormValues; drones: { id: string; name: string }[] }) {
  const [state, action] = useActionState<FormState, FormData>(saveBattery, {});
  const v = (k: keyof BatteryFormValues) => (state.values && k in state.values ? state.values[k] : String(initial[k] ?? ""));
  const e = (k: string) => state.fieldErrors?.[k];
  return (
    <form action={action} noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}
      <FormSection title="Battery" description="A label you'll recognise, such as the number written on the pack.">
        <Field label="Label" htmlFor="label" error={e("label")}>
          <Input id="label" name="label" defaultValue={v("label")} placeholder="e.g. Battery 3" required />
        </Field>
        <Field label="Aircraft" htmlFor="drone_id" error={e("drone_id")}>
          <NativeSelect key={v("drone_id")} id="drone_id" name="drone_id" defaultValue={v("drone_id")}>
            <option value="">Not assigned</option>
            {drones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Serial number" htmlFor="serial_number" error={e("serial_number")}>
          <Input id="serial_number" name="serial_number" defaultValue={v("serial_number")} />
        </Field>
        <Field label="Capacity (mAh)" htmlFor="capacity_mah" error={e("capacity_mah")}>
          <Input id="capacity_mah" name="capacity_mah" type="number" inputMode="numeric" min={1} defaultValue={v("capacity_mah")} />
        </Field>
        <Field label="Purchase date" htmlFor="purchase_date" error={e("purchase_date")}>
          <Input id="purchase_date" name="purchase_date" type="date" defaultValue={v("purchase_date")} />
        </Field>
      </FormSection>
      <FormSection title="Usage and condition" description="Recorded by you. Read the cycle count from your aircraft's app or keep your own tally.">
        <Field label="Charge cycles" htmlFor="charge_cycles" error={e("charge_cycles")}>
          <Input id="charge_cycles" name="charge_cycles" type="number" inputMode="numeric" min={0} defaultValue={v("charge_cycles")} />
        </Field>
        <Field label="Condition" htmlFor="condition" error={e("condition")}>
          <NativeSelect key={v("condition")} id="condition" name="condition" defaultValue={v("condition")}>
            {CONDITIONS.filter((c) => c.value !== "retired").map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FormSection>
      <FormSection title="Reminders" description="Optional. We remind you only when these conditions are met in your own records.">
        <Field label="Remind me at this many cycles" htmlFor="cycle_alert_at" error={e("cycle_alert_at")} hint="Use the figure from the manufacturer's guidance or your own procedures. We don't set one for you.">
          <Input id="cycle_alert_at" name="cycle_alert_at" type="number" inputMode="numeric" min={1} defaultValue={v("cycle_alert_at")} />
        </Field>
        <Field label="Next check due" htmlFor="next_check_on" error={e("next_check_on")} hint="For example a storage-charge or swelling check.">
          <Input id="next_check_on" name="next_check_on" type="date" defaultValue={v("next_check_on")} />
        </Field>
        <Field label="Notes" htmlFor="notes" error={e("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={3} defaultValue={v("notes")} />
        </Field>
      </FormSection>
      <div className="sticky bottom-0 -mx-5 mt-2 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href={initial.id ? `/app/batteries/${initial.id}` : "/app/batteries"}>Cancel</Link>
        </Button>
        <SubmitButton pendingText="Saving…">{initial.id ? "Save changes" : "Add battery"}</SubmitButton>
      </div>
    </form>
  );
}
