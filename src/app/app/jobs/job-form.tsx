"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveJob } from "./actions";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import { LocationPicker } from "@/components/location/location-picker";
import { JOB_STATUSES } from "@/lib/business";
import type { FormState } from "@/lib/validation/auth";
import type { PickedLocation, SavedLocation } from "@/lib/location";

export type JobFormValues = {
  id?: string;
  title: string;
  customer_id: string;
  status: string;
  start_date: string;
  start_time: string;
  end_date: string;
  end_time: string;
  location: PickedLocation | null;
  drone_ids: string[];
  requirements: string;
  notes: string;
  quote: string;
};

export function JobForm({
  initial,
  customers,
  drones,
  saved,
  canSave,
  limitNote,
}: {
  initial: JobFormValues;
  customers: { id: string; name: string }[];
  drones: { id: string; name: string }[];
  saved: SavedLocation[];
  canSave: boolean;
  limitNote: string | null;
}) {
  const [state, action] = useActionState<FormState, FormData>(saveJob, {});
  const [loc, setLoc] = useState<PickedLocation | null>(initial.location);
  const v = (k: Exclude<keyof JobFormValues, "location" | "drone_ids">) => (state.values && k in state.values ? state.values[k] : String(initial[k] ?? ""));
  const e = (k: string) => state.fieldErrors?.[k];
  return (
    <form action={action} noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="lat" value={loc?.lat ?? ""} />
      <input type="hidden" name="lon" value={loc?.lon ?? ""} />
      <input type="hidden" name="location_label" value={loc?.label ?? ""} />
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}

      <FormSection title="Job" description="What the work is and who it's for.">
        <Field label="Title" htmlFor="title" error={e("title")} className="sm:col-span-2">
          <Input id="title" name="title" defaultValue={v("title")} placeholder="e.g. Roof survey, 14 Mill Lane" required />
        </Field>
        <Field
          label="Customer"
          htmlFor="customer_id"
          error={e("customer_id")}
          hint={
            <Link href="/app/customers/new?next=job" className="text-[#8fb3ff] hover:text-cyan">
              Add a new customer
            </Link>
          }
        >
          <NativeSelect key={v("customer_id")} id="customer_id" name="customer_id" defaultValue={v("customer_id")}>
            <option value="">No customer</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Status" htmlFor="status" error={e("status")}>
          <NativeSelect key={v("status")} id="status" name="status" defaultValue={v("status")}>
            {JOB_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Quote (£)" htmlFor="quote" error={e("quote")}>
          <Input id="quote" name="quote" inputMode="decimal" defaultValue={v("quote")} placeholder="0.00" />
        </Field>
      </FormSection>

      <FormSection title="Schedule" description="UK time. Scheduled and in-progress jobs need a start.">
        <Field label="Start date" htmlFor="start_date" error={e("start_date")}>
          <Input id="start_date" name="start_date" type="date" defaultValue={v("start_date")} />
        </Field>
        <Field label="Start time" htmlFor="start_time" error={e("start_time")}>
          <Input id="start_time" name="start_time" type="time" defaultValue={v("start_time")} />
        </Field>
        <Field label="End date" htmlFor="end_date" error={e("end_date")}>
          <Input id="end_date" name="end_date" type="date" defaultValue={v("end_date")} />
        </Field>
        <Field label="End time" htmlFor="end_time" error={e("end_time")}>
          <Input id="end_time" name="end_time" type="time" defaultValue={v("end_time")} />
        </Field>
      </FormSection>

      <FormSection title="Location" description="The job site. Missions you plan for this job start from here.">
        <div className="sm:col-span-2">
          <LocationPicker value={loc} onChange={setLoc} saved={saved} canSave={canSave} saveLimitNote={limitNote} />
        </div>
      </FormSection>

      <FormSection title="Aircraft" description="Which aircraft you plan to use.">
        <fieldset className="sm:col-span-2">
          <legend className="sr-only">Aircraft</legend>
          {drones.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {drones.map((d) => (
                <label key={d.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-[13.5px] hover:bg-white/[0.02]">
                  <input type="checkbox" name="drone_ids" value={d.id} defaultChecked={initial.drone_ids.includes(d.id)} className="size-4 accent-[#3d7cff]" />
                  {d.name}
                </label>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-muted">
              No aircraft yet.{" "}
              <Link href="/app/drones/new" className="text-[#8fb3ff] hover:text-cyan">
                Add a drone
              </Link>
            </p>
          )}
        </fieldset>
      </FormSection>

      <FormSection title="Brief" description="The client's requirements and your own notes.">
        <Field label="Requirements" htmlFor="requirements" error={e("requirements")} className="sm:col-span-2">
          <Textarea id="requirements" name="requirements" rows={4} defaultValue={v("requirements")} placeholder="Shots, outputs, deadlines, access" />
        </Field>
        <Field label="Notes" htmlFor="notes" error={e("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={3} defaultValue={v("notes")} />
        </Field>
      </FormSection>

      <div className="sticky bottom-0 -mx-5 mt-2 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href={initial.id ? `/app/jobs/${initial.id}` : "/app/jobs"}>Cancel</Link>
        </Button>
        <SubmitButton pendingText="Saving…">{initial.id ? "Save changes" : "Create job"}</SubmitButton>
      </div>
    </form>
  );
}
