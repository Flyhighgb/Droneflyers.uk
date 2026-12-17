import Link from "next/link";
import type { Metadata } from "next";
import { History } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FlightCheckForm } from "@/components/flight-check/check-form";
import { BriefingView } from "@/components/flight-check/briefing-view";
import { getWorkspace } from "@/lib/workspace";
import { listLocations } from "@/lib/data/locations";
import { listDroneOptions } from "@/lib/data/drones";
import { recentChecks } from "@/lib/data/flight-checks";
import { runFlightCheck } from "@/lib/flight-check";
import { aviationStatus } from "@/lib/providers/aviation";
import { OUTCOME_COPY, OUTCOME_TONE } from "@/lib/briefing";
import { locationFromParams } from "@/lib/location";
import { formatUkTime, nextHourUk, todayUk, zonedToUtc } from "@/lib/time";

export const metadata: Metadata = { title: "Flight checker" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);


export default async function FlightCheckerPage({ searchParams }: PageProps<"/app/flight-checker">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const [{ locations, canSave, limitNote }, drones, history, data] = await Promise.all([listLocations(ws), listDroneOptions(ws), recentChecks(ws, 10), aviationStatus({ demo })]);
  const allLive = !!data && data.airspace.live && data.notam.live;
  const someLive = !!data && (data.airspace.live || data.notam.live);

  const nextHour = nextHourUk();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(str(sp.date) ?? "") ? str(sp.date)! : nextHour.date;
  const time = /^\d{2}:\d{2}$/.test(str(sp.time) ?? "") ? str(sp.time)! : nextHour.time;
  const heightNum = Number(str(sp.height));
  const height = Number.isInteger(heightNum) && heightNum >= 1 && heightNum <= 1000 ? heightNum : 60;
  const drone = drones.some((d) => d.id === sp.drone) ? (sp.drone as string) : "";
  const location = locationFromParams(sp);

  // Demo workspace: checks run on the server for display only and are never stored.
  const demoBriefing = demo && sp.run === "1" && location ? await runFlightCheck(ws, { lat: location.lat, lon: location.lon, label: location.label, plannedStart: zonedToUtc(date, time), heightM: height, droneId: drone || null }) : null;

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Flight checker"
        description="A pre-flight briefing for a place and time: airspace, temporary restrictions, permissions, operational requirements and weather."
        actions={
          <DataBadge
            mode={demo ? "demo" : allLive ? "live" : "offline"}
            label={demo ? "Sample aviation data" : allLive ? "Live aviation data" : someLive ? (data!.airspace.live ? "NOTAM data not connected" : "Airspace data not connected") : "Live airspace data not connected"}
          />
        }
      />

      {data && !allLive && (
        <p className="mt-4 rounded-xl border border-line-strong bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-2">
          {someLive
            ? `${data.airspace.live ? "Airspace data is live" : "NOTAM data is live"}, but ${data.airspace.live ? "NOTAM and temporary restriction" : "airspace and Flight Restriction Zone"} checks are not operational: ${(data.airspace.live ? data.notam.reason : data.airspace.reason) ?? ""} Those sections are marked as not checked.`
            : "Live airspace, Flight Restriction Zone and NOTAM checks are not yet operational. Checks you run now record the weather, daylight and operational requirements, and clearly mark airspace as not checked."}
        </p>
      )}
      {data && allLive && (
        <p className="mt-4 text-[12.5px] text-subtle">
          Airspace data updated {formatUkTime(data.airspace.updatedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}, NOTAMs updated {formatUkTime(data.notam.updatedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} (UK time).
        </p>
      )}

      <Card className="mt-4">
        <CardContent className="pt-5">
          <FlightCheckForm
            key={demoBriefing ? `${location?.lat}-${location?.lon}-${date}-${time}` : "form"}
            defaults={{ location, query: str(sp.q), date, time, height, drone }}
            drones={drones.map((d) => ({ id: d.id, name: d.name }))}
            saved={locations}
            canSave={canSave}
            limitNote={limitNote}
            minDate={todayUk()}
          />
        </CardContent>
      </Card>

      {demoBriefing && location && (
        <section className="mt-6" aria-label="Flight briefing">
          <BriefingView briefing={demoBriefing} meta={{ label: location.label, lat: location.lat, lon: location.lon, plannedStart: zonedToUtc(date, time).toISOString(), heightM: height, recordedAt: null }} />
        </section>
      )}

      <Card className="mt-6">
        <CardHeader>
          <div>
            <CardTitle>Recent checks</CardTitle>
            <CardDescription>{demo ? "Checks aren't saved in the demo workspace." : "Every check you run is recorded here."}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {history.length ? (
            <ul className="divide-y divide-line">
              {history.map((c) => (
                <li key={c.id}>
                  <Link href={`/app/flight-checker/${c.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[13px] hover:text-cyan">
                    <span className="min-w-0">
                      <span className="font-medium text-ink">{c.location_label ?? "Unnamed location"}</span>
                      <span className="block text-[12px] text-subtle">
                        For {formatUkTime(c.planned_start, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · checked {formatUkTime(c.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      {c.data_mode === "demo" && <DataBadge mode="demo" label="Sample" />}
                      <Badge tone={OUTCOME_TONE[c.outcome]}>{OUTCOME_COPY[c.outcome]}</Badge>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact icon={History} title="No checks yet" description={demo ? "Run a sample check above to see how a briefing looks." : "Run a check above. It will be recorded with its sources and results."} />
          )}
        </CardContent>
      </Card>
    </PageBody>
  );
}
