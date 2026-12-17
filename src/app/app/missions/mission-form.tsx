"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveMission } from "./actions";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import { LocationPicker } from "@/components/location/location-picker";
import type { FormState } from "@/lib/validation/auth";
import type { PickedLocation, SavedLocation } from "@/lib/location";

export type MissionFormValues = {
  id?: string;
  name: string;
  status: "draft" | "planned";
  date: string;
  time: string;
  duration: string;
  max_height_m: string;
  drone_id: string;
  location: PickedLocation | null;
  objectives: string;
  notes: string;
  checklist: string;
  job_id: string;
};

export function MissionForm({
  initial,
  drones,
  saved,
  canSave,
  limitNote,
  minDate,
  jobs = [],
}: {
  initial: MissionFormValues;
  drones: { id: string; name: string }[];
  saved: SavedLocation[];
  canSave: boolean;
  limitNote: string | null;
  minDate: string;
  jobs?: { id: string; name: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(saveMission, {});
  const [loc, setLoc] = useState<PickedLocation | null>(initial.location);
  const v = (k: keyof MissionFormValues) => (state.values && k in state.values ? state.values[k] : String(initial[k] ?? ""));
  const e = (k: string) => state.fieldErrors?.[k];
  const [height, setHeight] = useState(initial.max_height_m);

  return (
    <form action={action} noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      {jobs.length === 0 && initial.job_id && <input type="hidden" name="job_id" value={initial.job_id} />}
      <input type="hidden" name="lat" value={loc?.lat ?? ""} />
      <input type="hidden" name="lon" value={loc?.lon ?? ""} />
      <input type="hidden" name="location_label" value={loc?.label ?? ""} />
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}

      <FormSection title="Mission" description="Drafts can be saved without a date or place. A planned mission needs both.">
        <Field label="Name" htmlFor="name" error={e("name")} className="sm:col-span-2">
          <Input id="name" name="name" defaultValue={v("name")} placeholder="e.g. Roof inspection, 14 Mill Lane" required />
        </Field>
        <Field label="Status" htmlFor="status" error={e("status")}>
          <NativeSelect key={v("status")} id="status" name="status" defaultValue={v("status")}>
            <option value="planned">Planned</option>
            <option value="draft">Draft</option>
          </NativeSelect>
        </Field>
        <Field label="Aircraft" htmlFor="drone_id" error={e("drone_id")}>
          <NativeSelect key={v("drone_id")} id="drone_id" name="drone_id" defaultValue={v("drone_id")}>
            <option value="">No aircraft selected</option>
            {drones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {jobs.length > 0 && (
          <Field label="Business Hub job" htmlFor="job_id" error={e("job_id")} className="sm:col-span-2">
            <NativeSelect key={v("job_id")} id="job_id" name="job_id" defaultValue={v("job_id")}>
              <option value="">Not linked to a job</option>
              {jobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
        )}
        <Field label="Date" htmlFor="date" error={e("date")}>
          <Input id="date" name="date" type="date" min={initial.id ? undefined : minDate} defaultValue={v("date")} />
        </Field>
        <Field label="Start time (UK)" htmlFor="time" error={e("time")}>
          <Input id="time" name="time" type="time" defaultValue={v("time")} />
        </Field>
        <Field label="Expected duration (minutes)" htmlFor="duration" error={e("duration")}>
          <Input id="duration" name="duration" type="number" inputMode="numeric" min={1} max={1439} defaultValue={v("duration")} />
        </Field>
        <Field label="Maximum height (m)" htmlFor="max_height_m" error={e("max_height_m")} hint={Number(height) > 120 ? <span className="text-caution">Above the 120 m Open Category limit.</span> : undefined}>
          <Input id="max_height_m" name="max_height_m" type="number" inputMode="numeric" min={1} max={1000} defaultValue={v("max_height_m")} onChange={(ev) => setHeight(ev.target.value)} />
        </Field>
      </FormSection>

      <FormSection title="Location" description="Where you'll take off. The flight check uses this point.">
        <div className="sm:col-span-2">
          <LocationPicker value={loc} onChange={setLoc} saved={saved} canSave={canSave} saveLimitNote={limitNote} />
          {e("location") && (
            <p role="alert" className="mt-2 text-[12.5px] text-danger">
              {e("location")![0]}
            </p>
          )}
        </div>
      </FormSection>

      <FormSection title="Plan" description="What you're flying for, and anything the crew should know.">
        <Field label="Objectives" htmlFor="objectives" error={e("objectives")} className="sm:col-span-2">
          <Textarea id="objectives" name="objectives" rows={3} defaultValue={v("objectives")} />
        </Field>
        <Field label="Notes" htmlFor="notes" error={e("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={3} defaultValue={v("notes")} />
        </Field>
      </FormSection>

      <FormSection title="Checklist" description="One item per line. Start from ours or replace it with the checklist from your own procedures.">
        <Field label="Checklist items" htmlFor="checklist" error={e("checklist")} className="sm:col-span-2" hint="This starter list doesn't cover every requirement for every operation.">
          <Textarea id="checklist" name="checklist" rows={10} defaultValue={v("checklist")} />
        </Field>
      </FormSection>

      <div className="sticky bottom-0 -mx-5 mt-2 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href={initial.id ? `/app/missions/${initial.id}` : "/app/missions"}>Cancel</Link>
        </Button>
        <SubmitButton pendingText="Saving…">{initial.id ? "Save changes" : "Create mission"}</SubmitButton>
      </div>
    </form>
  );
}
