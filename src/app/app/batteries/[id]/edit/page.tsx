import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { listDroneOptions } from "@/lib/data/drones";
import { getBattery } from "@/lib/data/batteries";
import { BatteryForm } from "../../battery-form";

export const metadata: Metadata = { title: "Edit battery" };

export default async function EditBatteryPage({ params }: PageProps<"/app/batteries/[id]/edit">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "batteries")) redirect(`/app/batteries/${id}`);
  const [found, drones] = await Promise.all([getBattery(ws, id), listDroneOptions(ws)]);
  if (!found) notFound();
  const b = found.battery;
  if (b.condition === "retired") redirect(`/app/batteries/${id}`);
  const s = (n: number | null) => (n == null ? "" : String(n));
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title={`Edit ${b.label}`} />
      <Card className="mt-6 p-5 sm:p-6">
        <BatteryForm
          initial={{
            id: b.id, label: b.label, drone_id: b.drone_id ?? "", serial_number: b.serial_number ?? "", capacity_mah: s(b.capacity_mah),
            purchase_date: b.purchase_date ?? "", charge_cycles: String(b.charge_cycles), condition: b.condition, cycle_alert_at: s(b.cycle_alert_at),
            next_check_on: b.next_check_on ?? "", notes: b.notes ?? "",
          }}
          drones={[...drones.map((d) => ({ id: d.id, name: d.name })), ...(b.drone_id && !drones.some((d) => d.id === b.drone_id) ? [{ id: b.drone_id, name: "Archived aircraft" }] : [])]}
        />
      </Card>
    </PageBody>
  );
}
