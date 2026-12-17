import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Wrench } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { StatTile, ViewTabs } from "@/components/app/view-tabs";
import { getWorkspace } from "@/lib/workspace";
import { listMaintenance, type MaintenanceView } from "@/lib/data/maintenance";
import { listDroneOptions } from "@/lib/data/drones";
import { listBatteries } from "@/lib/data/batteries";
import { hasFeature, minTierFor } from "@/lib/plans";
import { DUE_META, dueState, formatPence, kindLabel, type DueState } from "@/lib/maintenance";
import { fmtDay } from "@/lib/batteries";
import { todayUk } from "@/lib/time";
import { CompleteMaintenanceButton } from "./maintenance-controls";

export const metadata: Metadata = { title: "Maintenance" };

const DESCRIPTION = "Inspections, repairs, replacements and firmware updates for your aircraft and equipment, with reminders for what's due.";
const ORDER: DueState[] = ["overdue", "due_soon", "scheduled", "logged"];
const GROUP_TITLE: Record<DueState, string> = { overdue: "Overdue", due_soon: "Due in the next 7 days", scheduled: "Later", logged: "Open", done: "Done" };

export default async function MaintenancePage({ searchParams }: PageProps<"/app/maintenance">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  if (!demo && !hasFeature(ws.tier, "maintenance"))
    return (
      <PageBody>
        <PageHeader title="Maintenance" description={DESCRIPTION} />
        <FeatureLocked title="Maintenance tracking" plan={minTierFor("maintenance").name}>
          Keep a maintenance log for every aircraft, schedule inspections and replacements, set repeating tasks and get reminders when work falls due.
        </FeatureLocked>
      </PageBody>
    );

  const view: MaintenanceView = sp.view === "done" ? "done" : sp.view === "all" ? "all" : "open";
  const droneFilter = typeof sp.drone === "string" ? sp.drone : undefined;
  const [{ records, error }, open, drones, { batteries }] = await Promise.all([
    listMaintenance(ws, view, { droneId: droneFilter }),
    view === "open" ? null : listMaintenance(ws, "open"),
    listDroneOptions(ws),
    listBatteries(ws),
  ]);
  const today = todayUk();
  const openRecords = view === "open" ? records : (open?.records ?? []);
  const counts = { overdue: 0, due_soon: 0 } as Record<DueState, number>;
  for (const r of openRecords) counts[dueState(r, today)] = (counts[dueState(r, today)] ?? 0) + 1;
  const droneName = new Map(drones.map((d) => [d.id, d.name]));
  const batteryName = new Map(batteries.map((b) => [b.id, b.label]));
  const canWrite = !demo;
  const filterQs = droneFilter ? `&drone=${droneFilter}` : "";

  const groups =
    view === "open"
      ? ORDER.map((s) => ({ key: s, title: GROUP_TITLE[s], items: records.filter((r) => dueState(r, today) === s) })).filter((g) => g.items.length)
      : [{ key: "all", title: "", items: records }];

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Maintenance"
        description={DESCRIPTION}
        actions={
          canWrite && (
            <Button asChild size="sm">
              <Link href={`/app/maintenance/new${droneFilter ? `?drone=${droneFilter}` : ""}`}>
                <Plus /> Add entry
              </Link>
            </Button>
          )
        }
      />
      {sp.deleted && <FormMessage tone="success" className="mt-6">Entry deleted.</FormMessage>}
      {error && <FormMessage tone="error" className="mt-6">{error}</FormMessage>}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Overdue" value={counts.overdue ?? 0} tone={counts.overdue ? "danger" : undefined} />
        <StatTile label="Due in 7 days" value={counts.due_soon ?? 0} tone={counts.due_soon ? "caution" : undefined} />
        <StatTile label="Open tasks" value={openRecords.length} />
        <StatTile label="Aircraft" value={drones.length} hint="Active aircraft" />
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <ViewTabs
          className="mt-0 flex-1"
          label="Maintenance views"
          tabs={[
            { href: `/app/maintenance?view=open${filterQs}`, label: "To do", on: view === "open" },
            { href: `/app/maintenance?view=done${filterQs}`, label: "History", on: view === "done" },
            { href: `/app/maintenance?view=all${filterQs}`, label: "All", on: view === "all" },
          ]}
        />
        {drones.length > 1 && (
          <form className="flex items-center gap-2 text-[13px]" action="/app/maintenance">
            <input type="hidden" name="view" value={view} />
            <label htmlFor="drone-filter" className="text-muted">
              Aircraft
            </label>
            <select id="drone-filter" name="drone" defaultValue={droneFilter ?? ""} className="h-8 rounded-lg border border-line-strong bg-surface-2 px-2 text-[13px]">
              <option value="">All</option>
              {drones.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <Button type="submit" size="sm" variant="secondary">
              Filter
            </Button>
          </form>
        )}
      </div>

      {records.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon={Wrench}
            title={view === "done" ? "No completed work yet" : view === "open" ? "Nothing due" : "No maintenance recorded"}
            description={view === "open" ? "Schedule inspections and replacements to get a reminder before they're due." : "Record repairs, replacements and inspections to build each aircraft's history."}
            action={
              canWrite && (
                <Button asChild size="sm">
                  <Link href="/app/maintenance/new">
                    <Plus /> Add entry
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="mt-4 space-y-6">
          {groups.map((g) => (
            <section key={g.key}>
              {g.title && <h2 className="mb-2 text-[12.5px] font-medium uppercase tracking-[0.08em] text-subtle">{g.title}</h2>}
              <Card className="divide-y divide-line">
                {g.items.map((r) => {
                  const st = dueState(r, today);
                  const meta = DUE_META[st];
                  return (
                    <div key={r.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:gap-4">
                      <Link href={`/app/maintenance/${r.id}`} className="min-w-0 flex-1 hover:text-ink">
                        <span className="block truncate font-medium text-ink">{r.title}</span>
                        <span className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px] text-muted">
                          <span>{kindLabel(r.kind)}</span>
                          <span>{(r.drone_id && droneName.get(r.drone_id)) || (r.drone_id ? "Archived aircraft" : "General equipment")}</span>
                          {r.battery_id && batteryName.get(r.battery_id) && <span>Battery {batteryName.get(r.battery_id)}</span>}
                          {r.repeat_days && <span>Every {r.repeat_days} days</span>}
                          {r.cost_pence != null && <span>{formatPence(r.cost_pence)}</span>}
                        </span>
                      </Link>
                      <span className="flex items-center gap-3">
                        <span className="text-[12.5px] text-muted">{r.completed ? `Done ${fmtDay(r.performed_on)}` : r.due_on ? `Due ${fmtDay(r.due_on)}` : ""}</span>
                        <Badge tone={meta.tone}>{meta.label}</Badge>
                        {canWrite && !r.completed && <CompleteMaintenanceButton id={r.id} today={today} repeats={!!r.repeat_days} />}
                      </span>
                    </div>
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
