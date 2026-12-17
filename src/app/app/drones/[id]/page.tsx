import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BatteryCharging, BookOpen, FileText, Paperclip, Plane, Plus, Wrench } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { droneName, getDroneProfile } from "@/lib/data/drones";
import { classMarkLabel, idRequirements, parseSpecs, STATUS_BADGE } from "@/lib/drone-specs";
import { formatDuration } from "@/lib/utils";
import { DroneActions } from "../drone-actions";
import { FileUpload } from "@/components/app/file-upload";
import { listDocuments } from "@/lib/data/business";
import { hasFeature } from "@/lib/plans";
import { conditionMeta } from "@/lib/batteries";
import { DUE_META, dueState } from "@/lib/maintenance";
import { docKindLabel } from "@/lib/documents/schema";
import { todayUk } from "@/lib/time";

export const metadata: Metadata = { title: "Aircraft" };

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2.5 text-[13.5px]">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right text-ink-2">{v ?? <span className="text-subtle">Not set</span>}</dd>
    </div>
  );
}

const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null);
const num = (n: number | null | undefined, unit: string) => (n == null ? null : `${n} ${unit}`);

export default async function DroneProfilePage({ params, searchParams }: PageProps<"/app/drones/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ws = await getWorkspace();
  const p = await getDroneProfile(ws, id);
  if (!p) notFound();
  const { drone } = p;
  const specs = parseSpecs(drone.specs);
  const minutes = p.flights.reduce((s, f) => s + f.duration_min, 0);
  const ids = idRequirements(drone.takeoff_mass_g, drone.has_camera);
  const badge = STATUS_BADGE[drone.status];
  const m = specs.manufacturer ?? {};
  const l = specs.limits ?? {};
  const hasLimits = Object.values(l).some((x) => x != null);
  const demo = ws.mode === "demo";
  const maintAllowed = demo || hasFeature(ws.tier, "maintenance");
  const battAllowed = demo || hasFeature(ws.tier, "batteries");
  const docsAllowed = demo || hasFeature(ws.tier, "documents");
  const canMaint = !demo && maintAllowed;
  const canBatt = !demo && battAllowed;
  const canDocs = !demo && docsAllowed;
  const docs = docsAllowed || ws.mode === "live" ? (await listDocuments(ws, { droneId: drone.id })).documents : [];
  const today = todayUk();

  return (
    <PageBody>
      <Link href="/app/drones" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> All drones
      </Link>
      {sp.saved && <FormMessage tone="success" className="mt-4">Aircraft saved.</FormMessage>}

      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line-strong bg-surface-3 shadow-card">
          {p.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.imageUrl} alt={droneName(drone)} className="size-full object-cover" />
          ) : (
            <Plane className="size-8 text-[#8fb3ff]" strokeWidth={1.25} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{droneName(drone)}</h1>
            <Badge tone={badge.tone}>{badge.label}</Badge>
            {ws.mode === "demo" && <DataBadge mode="demo" />}
          </div>
          <p className="mt-1 text-[14px] text-muted">
            {drone.manufacturer} {drone.model} · {classMarkLabel(drone.class_mark)}
            {drone.serial_number ? ` · S/N ${drone.serial_number}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <DroneActions id={drone.id} status={drone.status} name={droneName(drone)} flights={p.flights.length} disabled={ws.mode === "demo"} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Total flight time", formatDuration(minutes)],
          ["Flights", String(p.flights.length)],
          ["Last flown", fmtDate(p.flights[0]?.started_at ?? null) ?? "Never"],
          ["Batteries", String(p.batteries.length)],
        ].map(([k, v]) => (
          <Card key={k} className="p-4">
            <p className="text-[12px] text-muted">{k}</p>
            <p className="mt-1.5 text-[22px] font-semibold tabular-nums">{v}</p>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Flight history</CardTitle>
                <CardDescription>Logbook entries for this aircraft</CardDescription>
              </div>
              {ws.mode === "live" && (
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/app/logbook/new?drone=${drone.id}`}>
                    <Plus /> Log flight
                  </Link>
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {p.flights.length ? (
                <ul className="divide-y divide-line">
                  {p.flights.slice(0, 10).map((f) => (
                    <li key={f.id} className="flex items-center gap-3 py-2.5 text-[13.5px]">
                      <span className="w-24 shrink-0 text-muted">{fmtDate(f.started_at)}</span>
                      <span className="min-w-0 flex-1 truncate">{f.location_label ?? "No location"}</span>
                      <span className="hidden text-muted sm:inline">{f.purpose}</span>
                      <span className="w-16 text-right tabular-nums">{formatDuration(f.duration_min)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={BookOpen} title="No flights yet" description="Flights logged with this aircraft appear here." />
              )}
              {p.flights.length > 10 && (
                <Link href={`/app/logbook?drone=${drone.id}`} className="mt-3 inline-block text-[13px] text-[#8fb3ff] hover:text-cyan">
                  View all {p.flights.length} flights
                </Link>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Maintenance</CardTitle>
                  <CardDescription>Inspections, repairs and replacements</CardDescription>
                </div>
                {canMaint && (
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/app/maintenance/new?drone=${drone.id}`}>
                      <Plus /> Add
                    </Link>
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {p.maintenance.length ? (
                  <ul className="divide-y divide-line">
                    {p.maintenance.slice(0, 6).map((r) => {
                      const st = DUE_META[dueState(r, today)];
                      return (
                        <li key={r.id}>
                          <Link href={`/app/maintenance/${r.id}`} className="flex items-center gap-2 py-2 text-[13px] hover:text-ink">
                            <span className="min-w-0 flex-1 truncate">{r.title}</span>
                            <span className="shrink-0 text-muted">{fmtDate(r.performed_on ?? r.due_on)}</span>
                            <Badge tone={st.tone}>{st.label}</Badge>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState
                    compact
                    icon={Wrench}
                    title="No maintenance recorded"
                    description={maintAllowed ? "Record inspections, repairs and replacements for this aircraft." : "Maintenance tracking is part of FlightDesk Pro."}
                  />
                )}
                {p.maintenance.length > 6 && (
                  <Link href={`/app/maintenance?view=all&drone=${drone.id}`} className="mt-3 inline-block text-[13px] text-[#8fb3ff] hover:text-cyan">
                    View all {p.maintenance.length}
                  </Link>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Batteries</CardTitle>
                  <CardDescription>Cycles and condition as you recorded them</CardDescription>
                </div>
                {canBatt && (
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/app/batteries/new?drone=${drone.id}`}>
                      <Plus /> Add
                    </Link>
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {p.batteries.length ? (
                  <ul className="divide-y divide-line">
                    {p.batteries.map((b) => {
                      const c = conditionMeta(b.condition);
                      return (
                        <li key={b.id}>
                          <Link href={`/app/batteries/${b.id}`} className="flex items-center gap-2 py-2 text-[13px] hover:text-ink">
                            <span className="min-w-0 flex-1 truncate">{b.label}</span>
                            <span className="tabular-nums text-muted">{b.charge_cycles} cycles</span>
                            <Badge tone={c.tone}>{c.label}</Badge>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState
                    compact
                    icon={BatteryCharging}
                    title="No batteries linked"
                    description={battAllowed ? "Add batteries to track their cycles and condition with this aircraft." : "Battery management is part of FlightDesk Pro."}
                  />
                )}
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Documents</CardTitle>
                <CardDescription>Manuals, insurance, certificates and records for this aircraft</CardDescription>
              </div>
              {canDocs && (
                <div className="flex gap-2">
                  <FileUpload link={{ drone_id: drone.id }} label="Upload" />
                  <Button asChild variant="secondary" size="sm">
                    <Link href={`/app/documents/new?drone=${drone.id}`}>
                      <Plus /> New
                    </Link>
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent>
              {docs.length ? (
                <ul className="divide-y divide-line">
                  {docs.map((d) => (
                    <li key={d.id}>
                      <Link href={`/app/documents/${d.id}`} className="flex items-center gap-2 py-2 text-[13px] hover:text-ink">
                        {d.file_path ? <Paperclip className="size-4 shrink-0 text-subtle" /> : <FileText className="size-4 shrink-0 text-subtle" />}
                        <span className="min-w-0 flex-1 truncate">{d.title}</span>
                        <span className="text-muted">{d.file_path ? "File" : docKindLabel(d.kind)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  compact
                  icon={FileText}
                  title="No documents yet"
                  description={docsAllowed ? "Upload files or create documents linked to this aircraft." : "Documents and file storage are part of FlightDesk Professional."}
                />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="pt-2">
              <dl className="divide-y divide-line">
                <Row k="Take-off mass" v={num(drone.takeoff_mass_g, "g")} />
                <Row k="Class mark" v={classMarkLabel(drone.class_mark)} />
                <Row k="Camera" v={drone.has_camera ? "Yes" : "No"} />
                <Row k="Remote ID" v={drone.remote_id == null ? "Not sure" : drone.remote_id ? "Yes" : "No"} />
                <Row k="Operator ID on aircraft" v={drone.operator_id_displayed} />
                <Row k="Purchased" v={fmtDate(drone.purchase_date)} />
                <Row k="Warranty until" v={fmtDate(drone.warranty_expires)} />
              </dl>
              {ids && (
                <p className="mt-3 rounded-lg border border-line bg-surface-2/60 p-3 text-[12.5px] text-muted">
                  UK IDs for this aircraft: Flyer ID <span className="text-ink-2">{ids.flyerId.toLowerCase()}</span>, Operator ID <span className="text-ink-2">{ids.operatorId.toLowerCase()}</span>. Based on the CAA table; confirm with the CAA.
                </p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Manufacturer specifications</CardTitle>
                <CardDescription>{drone.specs_source ? `Source: ${drone.specs_source}` : "Entered by you"}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <dl className="divide-y divide-line">
                <Row k="Max wind resistance" v={num(m.max_wind_kmh, "km/h")} />
                <Row k="Max flight time" v={num(m.max_flight_time_min, "min")} />
                <Row k="Operating temperature" v={m.min_temp_c != null || m.max_temp_c != null ? `${m.min_temp_c ?? "?"} to ${m.max_temp_c ?? "?"} °C` : null} />
                <Row k="IP rating" v={m.ip_rating} />
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Your operating limits</CardTitle>
                <CardDescription>Used by the weather assessment</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              {hasLimits ? (
                <dl className="divide-y divide-line">
                  <Row k="Max wind" v={num(l.max_wind_kmh, "km/h")} />
                  <Row k="Max gusts" v={num(l.max_gust_kmh, "km/h")} />
                  <Row k="Min temperature" v={num(l.min_temp_c, "°C")} />
                  <Row k="Max chance of rain" v={num(l.max_precip_prob, "%")} />
                </dl>
              ) : (
                <p className="text-[13px] text-muted">No limits set. Add your own limits so the weather page can assess conditions for this aircraft.</p>
              )}
            </CardContent>
          </Card>
          {drone.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap text-[13.5px] text-ink-2">{drone.notes}</CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageBody>
  );
}
