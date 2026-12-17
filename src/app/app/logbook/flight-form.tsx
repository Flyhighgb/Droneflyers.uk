"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { saveFlight } from "./actions";
import { Field, Input, NativeSelect, Textarea } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { Button } from "@/components/ui/button";
import { FormSection } from "@/components/app/form-section";
import type { FlightLog } from "@/lib/supabase/types";
import type { FormState } from "@/lib/validation/auth";

export const PURPOSES = ["Recreational", "Practice", "Photography", "Video", "Inspection", "Survey", "Mapping", "Training", "Testing", "Other"];

function local(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

export function FlightForm({ flight, drones, defaultDrone, defaultPilot }: { flight?: FlightLog; drones: { id: string; name: string; archived: boolean }[]; defaultDrone?: string; defaultPilot: string }) {
  const [state, action] = useActionState<FormState, FormData>(saveFlight, {});
  const [tz, setTz] = useState(0);
  // Date/time defaults depend on the browser clock and zone, so set them after mount.
  const [when, setWhen] = useState<{ date: string; time: string } | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser clock/zone once on mount
    setTz(new Date().getTimezoneOffset());
    setWhen(flight ? local(flight.started_at) : local(new Date().toISOString()));
  }, [flight]);

  const v = (k: string, fallback: unknown) => (state.values && k in state.values ? state.values[k] : fallback == null ? "" : String(fallback));
  const e = (k: string) => state.fieldErrors?.[k];
  const purpose = v("purpose", flight?.purpose);

  return (
    <form action={action} noValidate>
      {flight && <input type="hidden" name="id" value={flight.id} />}
      <input type="hidden" name="tz_offset" value={tz} />
      {state.error && <FormMessage tone="error" className="mb-6">{state.error}</FormMessage>}

      <FormSection title="Flight" description="When, with what, and for how long.">
        <Field label="Aircraft" htmlFor="drone_id" error={e("drone_id")} className="sm:col-span-2">
          <NativeSelect key={v("drone_id", flight?.drone_id ?? defaultDrone)} id="drone_id" name="drone_id" defaultValue={v("drone_id", flight?.drone_id ?? defaultDrone)}>
            <option value="">No aircraft selected</option>
            {drones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
                {d.archived ? " (archived)" : ""}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Date" htmlFor="date" error={e("date")}>
          <Input id="date" name="date" type="date" key={when?.date} defaultValue={v("date", when?.date)} required />
        </Field>
        <Field label="Take-off time" htmlFor="time" error={e("time")}>
          <Input id="time" name="time" type="time" key={when?.time} defaultValue={v("time", when?.time)} required />
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <Field label="Duration: hours" htmlFor="hours" error={e("hours")}>
            <Input id="hours" name="hours" type="number" min={0} max={23} inputMode="numeric" defaultValue={v("hours", flight ? Math.floor(flight.duration_min / 60) : 0)} />
          </Field>
          <Field label="Minutes" htmlFor="minutes" error={e("minutes")}>
            <Input id="minutes" name="minutes" type="number" min={0} max={59} inputMode="numeric" defaultValue={v("minutes", flight ? flight.duration_min % 60 : "")} />
          </Field>
        </div>
      </FormSection>

      <FormSection title="Where and why">
        <Field label="Location" htmlFor="location_label" hint="A site name, postcode or description." error={e("location_label")} className="sm:col-span-2">
          <Input id="location_label" name="location_label" defaultValue={v("location_label", flight?.location_label)} />
        </Field>
        <Field label="Purpose" htmlFor="purpose" error={e("purpose")}>
          <NativeSelect id="purpose" name="purpose" defaultValue={purpose}>
            <option value="">Not specified</option>
            {[...new Set([...PURPOSES, ...(purpose && !PURPOSES.includes(purpose) ? [purpose] : [])])].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Pilot" htmlFor="pilot_name" error={e("pilot_name")}>
          <Input id="pilot_name" name="pilot_name" defaultValue={v("pilot_name", flight ? flight.pilot_name : defaultPilot)} />
        </Field>
      </FormSection>

      <FormSection title="Conditions and notes">
        <Field label="Weather" htmlFor="weather_summary" hint="What you observed, e.g. 'Light SW wind, overcast, dry'." error={e("weather_summary")} className="sm:col-span-2">
          <Input id="weather_summary" name="weather_summary" defaultValue={v("weather_summary", flight?.weather_summary)} />
        </Field>
        <Field label="Notes" htmlFor="notes" error={e("notes")} className="sm:col-span-2">
          <Textarea id="notes" name="notes" rows={4} defaultValue={v("notes", flight?.notes)} />
        </Field>
      </FormSection>

      <div className="sticky bottom-0 -mx-5 flex justify-end gap-2 border-t border-line bg-surface/95 px-5 py-4 backdrop-blur sm:-mx-6 sm:px-6">
        <Button asChild variant="ghost">
          <Link href="/app/logbook">Cancel</Link>
        </Button>
        <SubmitButton pendingText="Saving…">{flight ? "Save changes" : "Add flight"}</SubmitButton>
      </div>
    </form>
  );
}
