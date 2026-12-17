import type { Metadata } from "next";
import { DataBadge } from "@/components/ui/data-badge";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { ZoneExplorer } from "@/components/airspace/zone-explorer";
import { getWorkspace } from "@/lib/workspace";
import { listLocations } from "@/lib/data/locations";
import { aviationStatus } from "@/lib/providers/aviation";
import { SAMPLE_CENTRE } from "@/lib/aviation/zones";
import { formatUkTime } from "@/lib/time";

export const metadata: Metadata = { title: "Drone zones map" };

export default async function DroneZonesPage() {
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const [{ locations, canSave, limitNote }, data] = await Promise.all([listLocations(ws), aviationStatus({ demo })]);
  const live = !!data?.airspace.live;

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Drone zones map"
        description="See Flight Restriction Zones, restricted and danger areas and controlled airspace before you fly. Search for a place or tap the map, then tap a zone for its details."
        actions={<DataBadge mode={demo ? "demo" : live ? "live" : "offline"} label={demo ? "Sample zones" : live ? "Live airspace data" : "Airspace data not connected"} />}
      />

      {data && !live && (
        <p className="mt-4 rounded-xl border border-line-strong bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-2">
          Airspace data isn&apos;t loaded or is out of date, so no zones can be shown. {data.airspace.reason ?? ""}
        </p>
      )}
      {data && live && data.airspace.updatedAt && (
        <p className="mt-4 text-[12.5px] text-subtle">
          Airspace data updated {formatUkTime(data.airspace.updatedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} (UK time). Zones are redrawn from each new AIRAC cycle.
        </p>
      )}
      {demo && (
        <p className="mt-4 rounded-xl border border-demo/30 bg-demo-soft px-4 py-3 text-[13px] leading-relaxed text-ink-2">
          This demo shows made-up sample zones in the Peak District so you can see how the map works. Once official NATS and openAIP data is loaded, the map shows real zones across the UK.
        </p>
      )}

      <div className="mt-4">
        <ZoneExplorer saved={locations} canSave={canSave} limitNote={limitNote} initialView={demo ? { ...SAMPLE_CENTRE, zoom: 9.3 } : { lat: 53.5, lon: -2.0, zoom: 7 }} />
      </div>

      <p className="mt-4 text-[12px] leading-relaxed text-subtle">
        The map shows published airspace from the loaded data only. It is not a permission to fly and doesn&apos;t show NOTAMs or temporary restrictions. Always run a flight check and follow the Drone and Model Aircraft Code.
      </p>
    </PageBody>
  );
}
