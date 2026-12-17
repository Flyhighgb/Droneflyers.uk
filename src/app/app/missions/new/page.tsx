import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { listDroneOptions } from "@/lib/data/drones";
import { listLocations } from "@/lib/data/locations";
import { todayUk } from "@/lib/time";
import { MissionForm } from "../mission-form";
import { formValues } from "../form-values";

export const metadata: Metadata = { title: "New mission" };

export default async function NewMissionPage() {
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "missions")) redirect("/app/missions");
  const [drones, { locations, canSave, limitNote }] = await Promise.all([listDroneOptions(ws), listLocations(ws)]);
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="New mission" description="Only a name is needed for a draft. Add the date, time and place to plan it." />
      <Card className="mt-6 p-5 sm:p-6">
        <MissionForm initial={formValues()} drones={drones.map((d) => ({ id: d.id, name: d.name }))} saved={locations} canSave={canSave} limitNote={limitNote} minDate={todayUk()} />
      </Card>
    </PageBody>
  );
}
