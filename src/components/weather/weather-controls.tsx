"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { Label, NativeSelect } from "@/components/ui/input";
import { LocationPicker } from "@/components/location/location-picker";
import type { PickedLocation, SavedLocation } from "@/lib/location";

export function WeatherControls({
  location,
  saved,
  canSave,
  limitNote,
  drones,
  droneId,
}: {
  location: PickedLocation | null;
  saved: SavedLocation[];
  canSave: boolean;
  limitNote: string | null;
  drones: { id: string; name: string }[];
  droneId: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();

  function update(patch: Record<string, string | null>) {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === "") next.delete(k);
      else next.set(k, v);
    }
    start(() => router.replace(`${pathname}?${next}`, { scroll: false }));
  }

  return (
    <div className="grid gap-4 [&>*]:min-w-0 lg:grid-cols-[1fr_260px]" aria-busy={pending}>
      <LocationPicker
        value={location}
        saved={saved}
        canSave={canSave}
        saveLimitNote={limitNote}
        onChange={(l) => update({ lat: l.lat.toFixed(5), lon: l.lon.toFixed(5), label: l.label })}
        mapClassName="h-48 sm:h-56"
      />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="wx-drone">Aircraft</Label>
        <NativeSelect id="wx-drone" value={droneId ?? ""} onChange={(e) => update({ drone: e.target.value || null })}>
          <option value="">{drones.length ? "No aircraft selected" : "No drones yet"}</option>
          {drones.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </NativeSelect>
        <p className="text-[12px] leading-relaxed text-subtle">
          Choose an aircraft to compare the forecast with the limits recorded on its profile.
        </p>
        {pending && <p className="text-[12px] text-muted">Updating forecast…</p>}
      </div>
    </div>
  );
}
