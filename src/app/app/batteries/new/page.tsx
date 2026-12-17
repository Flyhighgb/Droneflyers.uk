import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { listDroneOptions } from "@/lib/data/drones";
import { BatteryForm } from "../battery-form";

export const metadata: Metadata = { title: "Add battery" };

export default async function NewBatteryPage({ searchParams }: PageProps<"/app/batteries/new">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "batteries")) redirect("/app/batteries");
  const drones = await listDroneOptions(ws);
  const drone = typeof sp.drone === "string" && drones.some((d) => d.id === sp.drone) ? sp.drone : "";
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="Add battery" description="Only a label is required. Everything else can be added later." />
      <Card className="mt-6 p-5 sm:p-6">
        <BatteryForm
          initial={{ label: "", drone_id: drone, serial_number: "", capacity_mah: "", purchase_date: "", charge_cycles: "0", condition: "good", cycle_alert_at: "", next_check_on: "", notes: "" }}
          drones={drones.map((d) => ({ id: d.id, name: d.name }))}
        />
      </Card>
    </PageBody>
  );
}
