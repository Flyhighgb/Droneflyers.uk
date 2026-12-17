"use client";

import { useActionState, useState } from "react";
import { MapPinned } from "lucide-react";
import { submitFlightCheck, type CheckState } from "@/app/app/flight-checker/actions";
import { Field, Input, NativeSelect } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { FormMessage } from "@/components/ui/form-message";
import { LocationPicker } from "@/components/location/location-picker";
import type { PickedLocation, SavedLocation } from "@/lib/location";

export type CheckDefaults = { location: PickedLocation | null; query?: string; date: string; time: string; height: number; drone: string };

export function FlightCheckForm({
  defaults,
  drones,
  saved,
  canSave,
  limitNote,
  minDate,
}: {
  defaults: CheckDefaults;
  drones: { id: string; name: string }[];
  saved: SavedLocation[];
  canSave: boolean;
  limitNote: string | null;
  minDate: string;
}) {
  const [state, action] = useActionState<CheckState, FormData>(submitFlightCheck, {});
  const [loc, setLoc] = useState<PickedLocation | null>(defaults.location);
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);
  const [height, setHeight] = useState(String(defaults.height));
  const [drone, setDrone] = useState(defaults.drone);
  const e = (k: string) => state.fieldErrors?.[k];
  const h = Number(height);

  return (
    <form action={action} noValidate className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <input type="hidden" name="lat" value={loc?.lat ?? ""} />
      <input type="hidden" name="lon" value={loc?.lon ?? ""} />
      <input type="hidden" name="label" value={loc?.label ?? ""} />
      <div className="min-w-0">
        <LocationPicker
          value={loc}
          onChange={setLoc}
          saved={saved}
          canSave={canSave}
          saveLimitNote={limitNote}
          initialQuery={defaults.location ? undefined : defaults.query}
          radiusM={Number.isFinite(h) && h > 0 ? Math.max(h, 50) : undefined}
        />
        {e("location") && (
          <p role="alert" className="mt-2 text-[12.5px] text-danger">
            {e("location")![0]}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-4">
        {state.error && <FormMessage tone="error">{state.error}</FormMessage>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Date" htmlFor="fc-date" error={e("date")}>
            <Input id="fc-date" name="date" type="date" value={date} min={minDate} onChange={(ev) => setDate(ev.target.value)} required />
          </Field>
          <Field label="Time (UK)" htmlFor="fc-time" error={e("time")}>
            <Input id="fc-time" name="time" type="time" value={time} onChange={(ev) => setTime(ev.target.value)} required />
          </Field>
        </div>
        <Field label="Aircraft" htmlFor="fc-drone" error={e("drone")}>
          <NativeSelect id="fc-drone" name="drone" value={drone} onChange={(ev) => setDrone(ev.target.value)}>
            <option value="">{drones.length ? "No aircraft selected" : "No drones yet"}</option>
            {drones.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Maximum height (m)" htmlFor="fc-height" error={e("height")}>
          <Input id="fc-height" name="height" type="number" inputMode="numeric" min={1} max={1000} value={height} onChange={(ev) => setHeight(ev.target.value)} required />
        </Field>
        {h > 120 && <p className="-mt-2 text-[12.5px] text-caution">Above the 120 m Open Category limit.</p>}
        <SubmitButton pendingText="Checking…" size="lg">
          <MapPinned /> Run flight check
        </SubmitButton>
        <p className="text-[12px] leading-relaxed text-subtle">
          Every check is recorded with its location, time, aircraft, data sources and results. A check is an aid to planning, not a permission to fly.
        </p>
      </div>
    </form>
  );
}
