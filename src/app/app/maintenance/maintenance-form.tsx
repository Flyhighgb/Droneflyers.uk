"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveMaintenance } from "./actions";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import { MAINTENANCE_KINDS } from "@/lib/maintenance";
import type { FormState } from "@/lib/validation/auth";
import { cn } from "@/lib/utils";

export type MaintenanceFormValues = {
  id?: string;
  kind: string;
  title: string;
  drone_id: string;
  battery_id: string;
  state: "done" | "planned";
  performed_on: string;
  due_on: string;
  repeat_days: string;
  cost: string;
  notes: string;
};

export function MaintenanceForm({
  initial,
  drones,
  batteries,
  today,
}: {
  initial: MaintenanceFormValues;
  drones: { id: string; name: string }[];
  batteries: { id: string; label: string; drone_id: string | null }[];
  today: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveMaintenance, {});
  const v = (k: keyof MaintenanceFormValues) => (state.values && k in state.values ? state.values[k] : String(initial[k] ?? ""));
  const e = (k: string) => state.fieldErrors?.[k];
  const [mode, setMode] = useState<"done" | "planned">((state.values?.state as "done" | "planned") ?? initial.state);
  const [drone, setDrone] = useState(v("drone_id"));
  const batteryChoices = batteries.filter((b) => !drone || !b.drone_id || b.drone_id === drone);

  return (
    <form action={action} noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="state" value={mode} />
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}
      <FormSection title="Work" description="What was done, or what needs doing.">
        <div className="sm:col-span-2">
          <div role="radiogroup" aria-label="Entry type" className="inline-flex rounded-lg border border-line-strong bg-surface-2 p-0.5 text-[13px]">
            {(
              [
                ["planned", "Plan or remind me"],
                ["done", "Record completed work"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                role="radio"
                aria-checked={mode === val}
                onClick={() => setMode(val)}
                className={cn("rounded-md px-3 py-1.5", mode === val ? "bg-surface-3 text-ink shadow-card" : "text-muted hover:text-ink")}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Field label="Type" htmlFor="kind" error={e("kind")}>
          <NativeSelect key={v("kind")} id="kind" name="kind" defaultValue={v("kind")}>
            {MAINTENANCE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Description" htmlFor="title" error={e("title")}>
          <Input id="title" name="title" defaultValue={v("title")} placeholder="e.g. Replace front propellers" />
        </Field>
        <Field label="Aircraft" htmlFor="drone_id" error={e("drone_id")}>
          <NativeSelect id="drone_id" name="drone_id" value={drone} onChange={(ev) => setDrone(ev.target.value)}>
            <option value="">No aircraft (general equipment)</option>
            {drones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Battery" htmlFor="battery_id" error={e("battery_id")}>
          <NativeSelect id="battery_id" name="battery_id" defaultValue={v("battery_id")} key={`${drone}-${v("battery_id")}`}>
            <option value="">No battery</option>
            {batteryChoices.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </FormSection>
      <FormSection title={mode === "done" ? "Completed" : "Reminder"} description={mode === "done" ? "When the work was carried out." : "We remind you 7 days before and again if it becomes overdue."}>
        {mode === "done" ? (
          <Field label="Date done" htmlFor="performed_on" error={e("performed_on")}>
            <Input id="performed_on" name="performed_on" type="date" max={today} defaultValue={v("performed_on") || today} />
          </Field>
        ) : (
          <Field label="Due date" htmlFor="due_on" error={e("due_on")}>
            <Input id="due_on" name="due_on" type="date" defaultValue={v("due_on")} />
          </Field>
        )}
        <Field label="Repeat every (days)" htmlFor="repeat_days" error={e("repeat_days")} hint="Optional. When you mark it done, the next one is scheduled automatically.">
          <Input id="repeat_days" name="repeat_days" type="number" inputMode="numeric" min={1} max={3650} defaultValue={v("repeat_days")} />
        </Field>
        <Field label="Cost (£)" htmlFor="cost" error={e("cost")}>
          <Input id="cost" name="cost" inputMode="decimal" defaultValue={v("cost")} placeholder="0.00" />
        </Field>
        <Field label="Notes" htmlFor="notes" error={e("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={4} defaultValue={v("notes")} placeholder="Parts used, findings, who did the work" />
        </Field>
      </FormSection>
      <div className="sticky bottom-0 -mx-5 mt-2 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href={initial.id ? `/app/maintenance/${initial.id}` : "/app/maintenance"}>Cancel</Link>
        </Button>
        <SubmitButton pendingText="Saving…">{initial.id ? "Save changes" : "Save entry"}</SubmitButton>
      </div>
    </form>
  );
}
