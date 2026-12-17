import Link from "next/link";
import type { Metadata } from "next";
import { CalendarRange, CheckSquare, MapPin, Plane, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { getWorkspace } from "@/lib/workspace";
import { listMissions, type MissionView } from "@/lib/data/missions";
import { listDroneOptions } from "@/lib/data/drones";
import { hasFeature, minTierFor } from "@/lib/plans";
import { MISSION_STATUS, parseChecklist } from "@/lib/missions";
import { formatUkTime, utcToZoned } from "@/lib/time";
import { cn, formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "Missions" };

const TABS: { id: MissionView; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "drafts", label: "Drafts" },
  { id: "past", label: "Past" },
];

export default async function MissionsPage({ searchParams }: PageProps<"/app/missions">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const allowed = demo || hasFeature(ws.tier, "missions");
  const view: MissionView = TABS.some((t) => t.id === sp.view) ? (sp.view as MissionView) : "upcoming";

  if (!allowed)
    return (
      <PageBody>
        <PageHeader title="Missions" description="Plan operations with a place, time, aircraft, checklist and pre-flight briefing." />
        <FeatureLocked title="The mission planner" plan={minTierFor("missions").name}>
          Schedule missions, run a flight check for each one, work through a checklist, export a briefing, and turn completed missions into logbook entries.
        </FeatureLocked>
      </PageBody>
    );

  const [missions, drones] = await Promise.all([listMissions(ws, view), listDroneOptions(ws)]);
  const droneName = new Map(drones.map((d) => [d.id, d.name]));
  const groups = new Map<string, typeof missions>();
  for (const m of missions) {
    const key = m.scheduled_start ? utcToZoned(new Date(m.scheduled_start)).date : "unscheduled";
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Missions"
        description="Plan operations with a place, time, aircraft, checklist and pre-flight briefing."
        actions={
          !demo && (
            <Button asChild size="sm">
              <Link href="/app/missions/new">
                <Plus /> New mission
              </Link>
            </Button>
          )
        }
      />
      {sp.deleted && (
        <FormMessage tone="success" className="mt-6">
          Mission deleted.
        </FormMessage>
      )}

      <nav className="mt-6 flex gap-1 border-b border-line" aria-label="Mission views">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={t.id === "upcoming" ? "/app/missions" : `/app/missions?view=${t.id}`}
            aria-current={view === t.id ? "page" : undefined}
            className={cn("-mb-px border-b-2 px-3 py-2 text-[13.5px]", view === t.id ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {missions.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon={CalendarRange}
            title={view === "upcoming" ? "No upcoming missions" : view === "drafts" ? "No drafts" : "No past missions"}
            description="Plan a mission with its location, time, aircraft and checklist, then run a pre-flight check for it."
            action={
              !demo && (
                <Button asChild size="sm">
                  <Link href="/app/missions/new">
                    <Plus /> New mission
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="mt-4 space-y-6">
          {[...groups.entries()].map(([date, list]) => (
            <section key={date}>
              <h2 className="mb-2 text-[12.5px] font-medium uppercase tracking-[0.08em] text-subtle">
                {date === "unscheduled" ? "No date yet" : new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}
              </h2>
              <Card className="divide-y divide-line">
                {list.map((m) => {
                  const items = parseChecklist(m.checklist);
                  const done = items.filter((i) => i.done).length;
                  const st = MISSION_STATUS[m.status];
                  return (
                    <Link key={m.id} href={`/app/missions/${m.id}`} className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:gap-4">
                      <span className="w-14 shrink-0 text-[15px] font-semibold tabular-nums">{m.scheduled_start ? formatUkTime(m.scheduled_start) : "–"}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{m.name}</span>
                        <span className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted">
                          <span className="flex items-center gap-1">
                            <MapPin className="size-3.5" /> {m.location_label ?? "No location"}
                          </span>
                          <span className="flex items-center gap-1">
                            <Plane className="size-3.5" /> {(m.drone_id && droneName.get(m.drone_id)) ?? "No aircraft"}
                          </span>
                          {m.expected_duration_min && <span>{formatDuration(m.expected_duration_min)}</span>}
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        {items.length > 0 && (
                          <span className={cn("flex items-center gap-1 text-[12.5px] tabular-nums", done === items.length ? "text-ok" : "text-muted")}>
                            <CheckSquare className="size-3.5" /> {done}/{items.length}
                          </span>
                        )}
                        <Badge tone={st.tone}>{st.label}</Badge>
                      </span>
                    </Link>
                  );
                })}
              </Card>
            </section>
          ))}
        </div>
      )}
    </PageBody>
  );
}
