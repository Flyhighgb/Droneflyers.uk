import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, Plus, Wrench } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody } from "@/components/app/page-header";
import { DetailRow } from "@/components/app/view-tabs";
import { getWorkspace } from "@/lib/workspace";
import { getBattery, listBatteries } from "@/lib/data/batteries";
import { listDroneOptions } from "@/lib/data/drones";
import { hasFeature } from "@/lib/plans";
import { batteryAttention, conditionMeta, fmtDay } from "@/lib/batteries";
import { DUE_META, dueState, kindLabel } from "@/lib/maintenance";
import { todayUk } from "@/lib/time";
import { BatteryMenu, CycleControl } from "../battery-controls";

export const metadata: Metadata = { title: "Battery" };

export default async function BatteryPage({ params, searchParams }: PageProps<"/app/batteries/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const found = await getBattery(ws, id);
  if (!found) notFound();
  const { battery: b, maintenance, replacedBy, replaces } = found;
  const [drones, { batteries }] = await Promise.all([listDroneOptions(ws), listBatteries(ws)]);
  const today = todayUk();
  const c = conditionMeta(b.condition);
  const retired = b.condition === "retired";
  const attention = batteryAttention(b, today);
  const canWrite = !demo && hasFeature(ws.tier, "batteries");
  const canMaint = !demo && hasFeature(ws.tier, "maintenance");
  const drone = drones.find((d) => d.id === b.drone_id);
  const pct = b.cycle_alert_at ? Math.min(100, (b.charge_cycles / b.cycle_alert_at) * 100) : null;

  return (
    <PageBody>
      <Link href="/app/batteries" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> All batteries
      </Link>
      {sp.saved && <FormMessage tone="success" className="mt-4">Battery saved.</FormMessage>}

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{b.label}</h1>
            <Badge tone={c.tone}>{c.label}</Badge>
            {demo && <DataBadge mode="demo" />}
          </div>
          <p className="mt-1 text-[14px] text-muted">
            {drone ? (
              <Link href={`/app/drones/${drone.id}`} className="hover:text-ink">
                {drone.name}
              </Link>
            ) : (
              "Not assigned to an aircraft"
            )}
            {b.serial_number ? ` · S/N ${b.serial_number}` : ""}
          </p>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <BatteryMenu
              id={b.id}
              label={b.label}
              retired={retired}
              others={batteries.filter((x) => x.id !== b.id && x.condition !== "retired").map((x) => ({ id: x.id, label: x.label }))}
              today={today}
              canLogMaintenance={canMaint}
            />
          </div>
        )}
      </div>

      {attention.length > 0 && (
        <FormMessage tone="warning" className="mt-5">
          {attention.map((a) => a.message).join(" ")}
        </FormMessage>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Charge cycles</CardTitle>
                <CardDescription>As recorded by you. FlightDesk doesn&apos;t read battery data from the aircraft.</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-[34px] font-semibold tabular-nums leading-none">
                {b.charge_cycles}
                {b.cycle_alert_at != null && <span className="ml-1 text-[15px] font-normal text-muted">of your {b.cycle_alert_at}-cycle reminder</span>}
              </p>
              {pct != null && (
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`${Math.round(pct)}% of your reminder threshold`}>
                  <div className={`h-full rounded-full ${pct >= 100 ? "bg-caution" : "bg-brand"}`} style={{ width: `${pct}%` }} />
                </div>
              )}
              {canWrite && !retired && (
                <div className="mt-4">
                  <CycleControl id={b.id} cycles={b.charge_cycles} />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Maintenance</CardTitle>
                <CardDescription>Entries linked to this battery</CardDescription>
              </div>
              {canMaint && (
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/app/maintenance/new?battery=${b.id}${b.drone_id ? `&drone=${b.drone_id}` : ""}`}>
                    <Plus /> Add entry
                  </Link>
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {maintenance.length ? (
                <ul className="divide-y divide-line">
                  {maintenance.map((m) => {
                    const st = DUE_META[dueState(m, today)];
                    return (
                      <li key={m.id}>
                        <Link href={`/app/maintenance/${m.id}`} className="flex items-center gap-3 py-2.5 text-[13.5px] hover:text-ink">
                          <span className="min-w-0 flex-1 truncate">{m.title}</span>
                          <span className="hidden text-muted sm:inline">{kindLabel(m.kind)}</span>
                          <span className="w-24 text-right text-muted">{fmtDay(m.performed_on ?? m.due_on)}</span>
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState compact icon={Wrench} title="No maintenance linked" description="Link inspections or replacements to this battery when you record them." />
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
                <DetailRow k="Capacity" v={b.capacity_mah ? `${b.capacity_mah.toLocaleString("en-GB")} mAh` : null} />
                <DetailRow k="Purchased" v={fmtDay(b.purchase_date) || null} />
                <DetailRow k="Next check" v={fmtDay(b.next_check_on) || null} />
                <DetailRow k="Cycle reminder" v={b.cycle_alert_at != null ? `${b.cycle_alert_at} cycles` : null} />
                {retired && <DetailRow k="Retired" v={fmtDay(b.retired_at) || "Yes"} />}
                {replacedBy && (
                  <DetailRow
                    k="Replaced by"
                    v={
                      <Link href={`/app/batteries/${replacedBy.id}`} className="text-[#8fb3ff] hover:text-cyan">
                        {replacedBy.label}
                      </Link>
                    }
                  />
                )}
                {replaces.map((r) => (
                  <DetailRow
                    key={r.id}
                    k="Replaced"
                    v={
                      <Link href={`/app/batteries/${r.id}`} className="text-[#8fb3ff] hover:text-cyan">
                        {r.label}
                      </Link>
                    }
                  />
                ))}
              </dl>
            </CardContent>
          </Card>
          {b.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap text-[13.5px] text-ink-2">{b.notes}</CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageBody>
  );
}
