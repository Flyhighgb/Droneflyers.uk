import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { todayUk } from "@/lib/time";
import { MaintenanceForm } from "../maintenance-form";
import { maintenanceOptions } from "../form-options";

export const metadata: Metadata = { title: "Add maintenance" };

export default async function NewMaintenancePage({ searchParams }: PageProps<"/app/maintenance/new">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "maintenance")) redirect("/app/maintenance");
  const { drones, batteries } = await maintenanceOptions(ws);
  const pick = (v: unknown, list: { id: string }[]) => (typeof v === "string" && list.some((x) => x.id === v) ? v : "");
  const battery = pick(sp.battery, batteries);
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="Add maintenance" description="Record completed work, or plan something and get a reminder when it's due." />
      <Card className="mt-6 p-5 sm:p-6">
        <MaintenanceForm
          initial={{
            kind: "inspection",
            title: "",
            drone_id: pick(sp.drone, drones),
            battery_id: battery,
            state: sp.done === "1" ? "done" : "planned",
            performed_on: "",
            due_on: "",
            repeat_days: "",
            cost: "",
            notes: "",
          }}
          drones={drones}
          batteries={batteries}
          today={todayUk()}
        />
      </Card>
    </PageBody>
  );
}
