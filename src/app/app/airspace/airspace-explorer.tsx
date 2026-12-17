"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LocationPicker } from "@/components/location/location-picker";
import type { PickedLocation, SavedLocation } from "@/lib/location";

export function AirspaceExplorer({ saved, canSave, limitNote }: { saved: SavedLocation[]; canSave: boolean; limitNote: string | null }) {
  const [loc, setLoc] = useState<PickedLocation | null>(null);
  return (
    <div className="space-y-3">
      <LocationPicker value={loc} onChange={setLoc} saved={saved} canSave={canSave} saveLimitNote={limitNote} mapClassName="h-[60vh] min-h-[380px] sm:h-[64vh]" />
      {loc && (
        <Button asChild>
          <Link href={`/app/flight-checker?lat=${loc.lat}&lon=${loc.lon}&label=${encodeURIComponent(loc.label)}`}>
            Run a full flight check here <ArrowRight />
          </Link>
        </Button>
      )}
    </div>
  );
}
