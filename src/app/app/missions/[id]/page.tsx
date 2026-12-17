import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { AlertTriangle, ArrowLeft, Clock, FileDown, Lock, MapPin, Mountain, Plane, Target } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { FlightMap } from "@/components/location/flight-map";
import { getWorkspace } from "@/lib/workspace";
import { getMission } from "@/lib/data/missions";
import { listDroneOptions } from "@/lib/data/drones";
import { hasFeature, minTierFor } from "@/lib/plans";
import { CHECK_STALE_MS, MISSION_STATUS, parseChecklist } from "@/lib/missions";
import { OUTCOME_COPY, OUTCOME_TONE } from "@/lib/briefing";
import { formatCoords } from "@/lib/location";
import { formatUkTime, nowMs, utcToZoned } from "@/lib/time";
import { formatDuration } from "@/lib/utils";
import { Checklist, CompleteButton, MissionMenu, RunCheckButton } from "../mission-controls";

export const metadata: Metadata = { title: "Mission" };

export default async function MissionPage({ params, searchParams }: PageProps<"/app/missions/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  if (!demo && !hasFeature(ws.tier, "missions"))
    return (
      <PageBody>
        <PageHeader title="Mission" />
        <FeatureLocked title="The mission planner" plan={minTierFor("missions").name}>
          Your missions are kept. Upgrade to view and edit them.
        </FeatureLocked>
      </PageBody>
    );

  const found = await getMission(ws, id);
  if (!found) notFound();
  const { mission: m, checks } = found;
  const drones = await listDroneOptions(ws);
  const drone = drones.find((d) => d.id === m.drone_id);
  const items = parseChecklist(m.checklist);
  const st = MISSION_STATUS[m.status];
  const start = m.scheduled_start ? new Date(m.scheduled_start) : null;
  const latest = checks[0] ?? null;
  const now = nowMs();
  const past = start ? start.getTime() < now : false;
  const readOnly = demo || ws.organisation?.role === "viewer" || m.status === "completed" || m.status === "cancelled";
  const checkBlocked = m.latitude == null || !start ? "Add a location, date and time first." : null;
  const latestStale = latest && start && start.getTime() - Date.parse(latest.created_at) > CHECK_STALE_MS;
  const checkChanged = latest && start && Math.abs(Date.parse(latest.planned_start) - start.getTime()) > 60_000;
  const sampleCheckHref =
    m.latitude != null && start
      ? `/app/flight-checker?${new URLSearchParams({ lat: String(m.latitude), lon: String(m.longitude), label: m.location_label ?? m.name, date: utcToZoned(start).date, time: utcToZoned(start).time, height: String(m.max_height_m ?? 60), drone: m.drone_id ?? "", run: "1" })}`
      : null;
  const canBrief = demo || hasFeature(ws.tier, "advanced_briefings");

  return (
    <PageBody>
      <Link href="/app/missions" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Missions
      </Link>
      <PageHeader
        eyebrow={
          <div className="flex items-center gap-2">
            <Badge tone={st.tone}>{st.label}</Badge>
            {demo && <DataBadge mode="demo" />}
          </div>
        }
        title={m.name}
        description={start ? `${formatUkTime(start, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK time` : "No date set"}
        actions={
          <>
            {canBrief ? (
              <Button asChild variant="secondary" size="sm">
                <a href={`/app/missions/${m.id}/briefing`} download>
                  <FileDown /> Briefing PDF
                </a>
              </Button>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href="/pricing">
                  <Lock /> Briefing PDF with Pro
                </Link>
              </Button>
            )}
            {!readOnly && <MissionMenu id={m.id} name={m.name} status={m.status} />}
          </>
        }
      />

      {sp.saved && (
        <FormMessage tone="success" className="mt-6">
          Mission saved.
        </FormMessage>
      )}
      {m.max_height_m != null && m.max_height_m > 120 && (
        <FormMessage tone="error" className="mt-6">
          The planned height of {m.max_height_m} m is above the 120 m Open Category limit. This mission needs an operational authorisation.
        </FormMessage>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_380px] [&>*]:min-w-0">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Plan</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 md:grid-cols-2">
              <dl className="grid grid-cols-[24px_1fr] gap-x-2 gap-y-3 text-[13.5px]">
                <MapPin className="mt-0.5 size-4 text-subtle" />
                <dd>
                  {m.location_label ?? "No location"}
                  {m.latitude != null && m.longitude != null && m.location_label !== formatCoords(m.latitude, m.longitude) && <span className="block text-[12px] tabular-nums text-subtle">{formatCoords(m.latitude, m.longitude)}</span>}
                </dd>
                <Plane className="mt-0.5 size-4 text-subtle" />
                <dd>
                  {drone ? (
                    <Link href={`/app/drones/${drone.id}`} className="hover:text-cyan">
                      {drone.name}
                    </Link>
                  ) : (
                    "No aircraft selected"
                  )}
                </dd>
                <Clock className="mt-0.5 size-4 text-subtle" />
                <dd>{m.expected_duration_min ? formatDuration(m.expected_duration_min) : "Duration not set"}</dd>
                <Mountain className="mt-0.5 size-4 text-subtle" />
                <dd>{m.max_height_m != null ? `Up to ${m.max_height_m} m` : "Height not set"}</dd>
                {m.objectives && (
                  <>
                    <Target className="mt-0.5 size-4 text-subtle" />
                    <dd className="whitespace-pre-line text-ink-2">{m.objectives}</dd>
                  </>
                )}
              </dl>
              {m.latitude != null && m.longitude != null ? (
                <FlightMap lat={m.latitude} lon={m.longitude} radiusM={m.max_height_m ? Math.max(m.max_height_m, 50) : undefined} airspace className="h-64" />
              ) : null}
              {m.notes && <p className="whitespace-pre-line text-[13px] text-muted md:col-span-2">{m.notes}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Checklist</CardTitle>
                <CardDescription>Your own list for this mission. It doesn&apos;t replace your operating procedures.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {items.length ? <Checklist missionId={m.id} items={items} readOnly={readOnly} /> : <p className="text-[13px] text-muted">No checklist items. Edit the mission to add some.</p>}
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Pre-flight check</CardTitle>
                <CardDescription>For this mission&apos;s place, time, aircraft and height</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-[13px]">
              {latest ? (
                <>
                  <Link href={`/app/flight-checker/${latest.id}`} className="block rounded-xl border border-line bg-surface-2/50 p-3 hover:border-line-strong">
                    <Badge tone={OUTCOME_TONE[latest.outcome]}>{OUTCOME_COPY[latest.outcome]}</Badge>
                    <p className="mt-2 text-muted">
                      Checked {formatDistanceToNowStrict(new Date(latest.created_at), { addSuffix: true })} · view briefing
                    </p>
                  </Link>
                  {(latestStale || checkChanged) && !past && (
                    <p className="flex gap-2 text-caution">
                      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                      {checkChanged ? "The mission time changed since this check. Run it again." : "This check is more than 6 hours before take-off. Run it again closer to the flight."}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-muted">No check yet for this mission.</p>
              )}
              {demo ? (
                sampleCheckHref && (
                  <Button asChild size="sm" variant="secondary">
                    <Link href={sampleCheckHref}>Run a sample check</Link>
                  </Button>
                )
              ) : (
                !readOnly && <RunCheckButton missionId={m.id} disabledReason={checkBlocked} variant={latest ? "secondary" : "primary"} />
              )}
              {checks.length > 1 && (
                <details className="pt-1">
                  <summary className="cursor-pointer text-[12.5px] text-muted">Earlier checks ({checks.length - 1})</summary>
                  <ul className="mt-2 space-y-1.5">
                    {checks.slice(1).map((c) => (
                      <li key={c.id}>
                        <Link href={`/app/flight-checker/${c.id}`} className="flex items-center justify-between gap-2 text-[12.5px] hover:text-cyan">
                          <span className="text-muted">{formatUkTime(c.created_at, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                          <Badge tone={OUTCOME_TONE[c.outcome]}>{OUTCOME_COPY[c.outcome]}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </CardContent>
          </Card>

          {m.status === "planned" && !demo && !readOnly && (
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>After the flight</CardTitle>
                  <CardDescription>{past ? "Record what you flew." : "Available once the scheduled time has passed."}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>{past ? <CompleteButton missionId={m.id} /> : <p className="text-[13px] text-muted">Completing the mission creates a logbook entry you can adjust.</p>}</CardContent>
            </Card>
          )}
          {m.status === "completed" && (
            <Card>
              <EmptyState compact icon={Target} title="Mission completed" description="Its logbook entry is in your logbook, linked to this mission." />
            </Card>
          )}
        </div>
      </div>
    </PageBody>
  );
}
