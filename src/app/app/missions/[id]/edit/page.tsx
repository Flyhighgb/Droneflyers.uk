import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { getMission } from "@/lib/data/missions";
import { listDroneOptions } from "@/lib/data/drones";
import { listLocations } from "@/lib/data/locations";
import { listJobOptions } from "@/lib/data/business";
import { todayUk } from "@/lib/time";
import { MissionForm } from "../../mission-form";
import { formValues } from "../../form-values";

export const metadata: Metadata = { title: "Edit mission" };

export default async function EditMissionPage({ params }: PageProps<"/app/missions/[id]/edit">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "missions")) redirect(`/app/missions/${id}`);
  const found = await getMission(ws, id);
  if (!found) notFound();
  const [drones, { locations, canSave, limitNote }, jobs] = await Promise.all([listDroneOptions(ws), listLocations(ws), hasFeature(ws.tier, "jobs") ? listJobOptions(ws) : []]);
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title={`Edit ${found.mission.name}`} />
      <Card className="mt-6 p-5 sm:p-6">
        <MissionForm initial={formValues(found.mission)} drones={drones.map((d) => ({ id: d.id, name: d.name }))} saved={locations} canSave={canSave} limitNote={limitNote} minDate={todayUk()} jobs={jobs} />
      </Card>
    </PageBody>
  );
}
