"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPinned } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";

export function QuickCheckForm({ drones }: { drones: { id: string; name: string }[] }) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const q = String(fd.get("q") ?? "").trim();
        if (q.length < 2) {
          setError("Enter a UK postcode or place name.");
          return;
        }
        setError(null);
        const params = new URLSearchParams({ q, date: String(fd.get("date")), time: String(fd.get("time")), height: String(fd.get("height")) });
        const drone = String(fd.get("drone") ?? "");
        if (drone) params.set("drone", drone);
        router.push(`/app/flight-checker?${params}`);
      }}
      noValidate
    >
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="qc-q">Location</Label>
        <Input id="qc-q" name="q" placeholder="Postcode or place, e.g. SW1A 1AA" aria-invalid={!!error} aria-describedby="qc-q-error" />
        {error && (
          <p id="qc-q-error" role="alert" className="text-[12.5px] text-danger">
            {error}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="qc-date">Date</Label>
        <Input id="qc-date" name="date" type="date" defaultValue={today} min={today} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="qc-time">Time</Label>
        <Input id="qc-time" name="time" type="time" defaultValue="12:00" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="qc-drone">Aircraft</Label>
        <NativeSelect id="qc-drone" name="drone" defaultValue="">
          <option value="">{drones.length ? "Select a drone" : "No drones yet"}</option>
          {drones.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="qc-height">Max height (m)</Label>
        <Input id="qc-height" name="height" type="number" min={1} max={500} defaultValue={60} inputMode="numeric" />
      </div>
      <Button type="submit" className="sm:col-span-2">
        <MapPinned /> Run flight check
      </Button>
    </form>
  );
}
