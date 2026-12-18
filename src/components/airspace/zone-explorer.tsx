"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPinned } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/location/location-picker";
import type { PickedLocation, SavedLocation } from "@/lib/location";

/** Full-size drone-zone map with place search, and a shortcut to a full flight check for the chosen point. */
export function ZoneExplorer({
  saved,
  canSave,
  limitNote,
  initialView,
}: {
  saved: SavedLocation[];
  canSave: boolean;
  limitNote?: string | null;
  initialView: { lat: number; lon: number; zoom: number };
}) {
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  const checkHref = loc ? `/app/flight-checker?${new URLSearchParams({ lat: String(loc.lat), lon: String(loc.lon), label: loc.label })}` : null;
  return (
    <div className="space-y-3">
      <LocationPicker
        value={loc}
        onChange={setLoc}
        saved={saved}
        canSave={canSave}
        saveLimitNote={limitNote}
        initialView={initialView}
        cooperativeGestures={false}
        mapClassName="h-[60vh] min-h-[420px] sm:h-[65vh]"
      />
      {checkHref && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 text-[13px]">
          <p className="text-ink-2">Want the full picture for this spot? A flight check adds NOTAMs, weather, daylight and the permissions you need.</p>
          <Button asChild size="sm">
            <Link href={checkHref}>
              <MapPinned /> Check this location
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
