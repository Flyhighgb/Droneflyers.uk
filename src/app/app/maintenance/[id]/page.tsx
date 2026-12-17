import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataBadge } from "@/components/ui/data-badge";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody } from "@/components/app/page-header";
import { DetailRow } from "@/components/app/view-tabs";
import { getWorkspace } from "@/lib/workspace";
import { getMaintenance } from "@/lib/data/maintenance";
import { listDroneOptions } from "@/lib/data/drones";
import { listBatteries } from "@/lib/data/batteries";
import { hasFeature } from "@/lib/plans";
import { DUE_META, dueState, formatPence, kindLabel } from "@/lib/maintenance";
import { daysBetween, fmtDay } from "@/lib/batteries";
import { todayUk } from "@/lib/time";
import { CompleteMaintenanceButton, MaintenanceMenu } from "../maintenance-controls";

export const metadata: Metadata = { title: "Maintenance" };

export default async function MaintenanceDetailPage({ params, searchParams }: PageProps<"/app/maintenance/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const r = await getMaintenance(ws, id);
  if (!r) notFound();
  const [drones, { batteries }] = await Promise.all([listDroneOptions(ws), listBatteries(ws)]);
  const today = todayUk();
  const st = dueState(r, today);
  const meta = DUE_META[st];
  const drone = drones.find((d) => d.id === r.drone_id);
  const battery = batteries.find((b) => b.id === r.battery_id);
  const canWrite = !demo && hasFeature(ws.tier, "maintenance");
  const days = r.due_on ? daysBetween(today, r.due_on) : null;

  return (
    <PageBody className="max-w-4xl">
      <Link href="/app/maintenance" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Maintenance
      </Link>
      {sp.saved && <FormMessage tone="success" className="mt-4">Entry saved.</FormMessage>}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{r.title}</h1>
            <Badge tone={meta.tone}>{meta.label}</Badge>
            {demo && <DataBadge mode="demo" />}
          </div>
          <p className="mt-1 text-[14px] text-muted">
            {kindLabel(r.kind)}
            {r.completed
              ? ` · done ${fmtDay(r.performed_on)}`
              : days != null
                ? ` · ${days < 0 ? `${-days} day${days === -1 ? "" : "s"} overdue` : days === 0 ? "due today" : `due in ${days} day${days === 1 ? "" : "s"}`}`
                : ""}
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            {!r.completed && <CompleteMaintenanceButton id={r.id} today={today} repeats={!!r.repeat_days} />}
            <MaintenanceMenu id={r.id} title={r.title} completed={r.completed} />
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="pt-2">
            <dl className="divide-y divide-line">
              <DetailRow
                k="Aircraft"
                v={drone ? <Link href={`/app/drones/${drone.id}`} className="text-[#8fb3ff] hover:text-cyan">{drone.name}</Link> : r.drone_id ? "Archived aircraft" : "General equipment"}
              />
              <DetailRow k="Battery" v={battery ? <Link href={`/app/batteries/${battery.id}`} className="text-[#8fb3ff] hover:text-cyan">{battery.label}</Link> : null} />
              <DetailRow k={r.completed ? "Done on" : "Due on"} v={fmtDay(r.completed ? r.performed_on : r.due_on) || null} />
              <DetailRow k="Repeats" v={r.repeat_days ? `Every ${r.repeat_days} days` : "No"} />
              <DetailRow k="Cost" v={formatPence(r.cost_pence)} />
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent className="whitespace-pre-wrap text-[13.5px] text-ink-2">{r.notes || <span className="text-subtle">No notes.</span>}</CardContent>
        </Card>
      </div>
    </PageBody>
  );
}
