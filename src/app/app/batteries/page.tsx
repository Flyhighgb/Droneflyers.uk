import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, BatteryCharging, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { StatTile, ViewTabs } from "@/components/app/view-tabs";
import { getWorkspace } from "@/lib/workspace";
import { listBatteries } from "@/lib/data/batteries";
import { listDroneOptions } from "@/lib/data/drones";
import { hasFeature, minTierFor } from "@/lib/plans";
import { batteryAttention, batteryStats, conditionMeta, fmtDay } from "@/lib/batteries";
import { todayUk } from "@/lib/time";

export const metadata: Metadata = { title: "Batteries" };

const DESCRIPTION = "Track each battery's aircraft, charge cycles, condition and checks. Values are what you record; FlightDesk doesn't read battery telemetry.";

export default async function BatteriesPage({ searchParams }: PageProps<"/app/batteries">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  if (!demo && !hasFeature(ws.tier, "batteries"))
    return (
      <PageBody>
        <PageHeader title="Batteries" description={DESCRIPTION} />
        <FeatureLocked title="Battery management" plan={minTierFor("batteries").name}>
          Record every battery against its aircraft, log charge cycles and condition, set your own reminder thresholds, and keep a history of replacements.
        </FeatureLocked>
      </PageBody>
    );

  const retiredView = sp.view === "retired";
  const [{ batteries: all, error }, drones] = await Promise.all([listBatteries(ws), listDroneOptions(ws)]);
  const today = todayUk();
  const stats = batteryStats(all, today);
  const list = all.filter((b) => (retiredView ? b.condition === "retired" : b.condition !== "retired"));
  const droneName = new Map(drones.map((d) => [d.id, d.name]));
  const attention = all.map((b) => ({ b, reasons: batteryAttention(b, today) })).filter((x) => x.reasons.length);

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Batteries"
        description={DESCRIPTION}
        actions={
          !demo && (
            <Button asChild size="sm">
              <Link href="/app/batteries/new">
                <Plus /> Add battery
              </Link>
            </Button>
          )
        }
      />
      {sp.deleted && <FormMessage tone="success" className="mt-6">Battery deleted.</FormMessage>}
      {error && <FormMessage tone="error" className="mt-6">{error}</FormMessage>}

      {all.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatTile label="In service" value={stats.inService} hint={`${stats.retired} retired`} />
          <StatTile label="Average cycles" value={stats.averageCycles ?? "–"} hint="Across batteries in service" />
          <StatTile label="Most cycles" value={stats.highestCycles?.cycles ?? "–"} hint={stats.highestCycles?.label} />
          <StatTile label="Need attention" value={stats.needsAttention} hint="From your thresholds and dates" tone={stats.needsAttention ? "caution" : undefined} />
        </div>
      )}

      {attention.length > 0 && !retiredView && (
        <Card className="mt-4 border-caution/25">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-caution" /> Reminders
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-line">
              {attention.map(({ b, reasons }) => (
                <li key={b.id}>
                  <Link href={`/app/batteries/${b.id}`} className="flex flex-col gap-0.5 py-2.5 text-[13.5px] hover:text-ink sm:flex-row sm:gap-4">
                    <span className="w-40 shrink-0 font-medium">{b.label}</span>
                    <span className="text-muted">{reasons.map((r) => r.message).join(" ")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <ViewTabs
        label="Battery views"
        tabs={[
          { href: "/app/batteries", label: "In service", on: !retiredView, count: stats.inService },
          { href: "/app/batteries?view=retired", label: "Retired", on: retiredView, count: stats.retired },
        ]}
      />

      {list.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon={BatteryCharging}
            title={retiredView ? "No retired batteries" : "No batteries yet"}
            description={retiredView ? "Batteries you retire or replace are kept here with their history." : "Add your batteries to track cycles, condition and checks for each one."}
            action={
              !demo &&
              !retiredView && (
                <Button asChild size="sm">
                  <Link href="/app/batteries/new">
                    <Plus /> Add battery
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13.5px]">
            <thead className="text-[12px] text-subtle">
              <tr className="border-b border-line">
                <th className="px-4 py-2.5 font-medium">Battery</th>
                <th className="px-4 py-2.5 font-medium">Aircraft</th>
                <th className="px-4 py-2.5 text-right font-medium">Cycles</th>
                <th className="px-4 py-2.5 font-medium">Condition</th>
                <th className="px-4 py-2.5 font-medium">{retiredView ? "Retired" : "Next check"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((b) => {
                const c = conditionMeta(b.condition);
                const flagged = batteryAttention(b, today).length > 0;
                return (
                  <tr key={b.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <Link href={`/app/batteries/${b.id}`} className="font-medium text-ink hover:text-[#8fb3ff]">
                        {b.label}
                      </Link>
                      {b.serial_number && <span className="block text-[12px] text-subtle">S/N {b.serial_number}</span>}
                    </td>
                    <td className="px-4 py-3 text-muted">{(b.drone_id && droneName.get(b.drone_id)) || "Not assigned"}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {b.charge_cycles}
                      {b.cycle_alert_at != null && <span className="text-subtle"> / {b.cycle_alert_at}</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-2">
                        <Badge tone={c.tone}>{c.label}</Badge>
                        {flagged && <AlertTriangle className="size-3.5 text-caution" aria-label="Needs attention" />}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted">{retiredView ? fmtDay(b.retired_at) || "–" : fmtDay(b.next_check_on) || "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </PageBody>
  );
}
