import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { getMaintenance } from "@/lib/data/maintenance";
import { todayUk } from "@/lib/time";
import { MaintenanceForm } from "../../maintenance-form";
import { maintenanceOptions } from "../../form-options";

export const metadata: Metadata = { title: "Edit maintenance" };

export default async function EditMaintenancePage({ params }: PageProps<"/app/maintenance/[id]/edit">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "maintenance")) redirect(`/app/maintenance/${id}`);
  const r = await getMaintenance(ws, id);
  if (!r) notFound();
  const { drones, batteries } = await maintenanceOptions(ws, r);
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="Edit maintenance" />
      <Card className="mt-6 p-5 sm:p-6">
        <MaintenanceForm
          initial={{
            id: r.id, kind: r.kind, title: r.title, drone_id: r.drone_id ?? "", battery_id: r.battery_id ?? "", state: r.completed ? "done" : "planned",
            performed_on: r.performed_on ?? "", due_on: r.due_on ?? "", repeat_days: r.repeat_days?.toString() ?? "",
            cost: r.cost_pence != null ? (r.cost_pence / 100).toFixed(2) : "", notes: r.notes ?? "",
          }}
          drones={drones}
          batteries={batteries}
          today={todayUk()}
        />
      </Card>
    </PageBody>
  );
}
