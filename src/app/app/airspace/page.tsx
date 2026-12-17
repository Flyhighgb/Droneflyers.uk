import type { Metadata } from "next";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FormMessage } from "@/components/ui/form-message";
import { getWorkspace } from "@/lib/workspace";
import { listLocations } from "@/lib/data/locations";
import { AirspaceExplorer } from "./airspace-explorer";

export const metadata: Metadata = { title: "Airspace map" };

export default async function AirspaceMapPage() {
  const ws = await getWorkspace();
  const { locations, canSave, limitNote } = await listLocations(ws);
  return (
    <PageBody>
      <PageHeader
        title="Airspace map"
        description="Flight Restriction Zones, prohibited, restricted and danger areas, control zones and other airspace from the loaded UK data. Search a place or move the map; click a zone for its name, heights and source."
      />
      <div className="mt-6 space-y-4">
        {ws.mode === "demo" && <FormMessage tone="info">Demo workspace: the zones near Castleton in the Peak District are made-up samples to show how the map works. They are not real airspace.</FormMessage>}
        <AirspaceExplorer saved={locations} canSave={canSave} limitNote={limitNote} />
        <p className="max-w-3xl text-[12.5px] leading-relaxed text-muted">
          The map shows only what is in the loaded airspace data, and it is never permission to fly. NOTAMs and temporary restrictions aren&apos;t drawn. Before every flight, check the official sources, get landowner permission to take off and land, and follow the Drone Code and your operational authorisation. Use the flight checker for a full briefing.
        </p>
      </div>
    </PageBody>
  );
}
