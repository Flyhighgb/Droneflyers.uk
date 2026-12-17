import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { droneName, getDroneProfile } from "@/lib/data/drones";
import { parseSpecs } from "@/lib/drone-specs";
import { DroneForm } from "../../drone-form";

export const metadata: Metadata = { title: "Edit drone" };

export default async function EditDronePage({ params }: PageProps<"/app/drones/[id]/edit">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "demo") redirect(`/app/drones/${id}`);
  const profile = await getDroneProfile(ws, id);
  if (!profile) notFound();
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title={`Edit ${droneName(profile.drone)}`} />
      <Card className="mt-6 p-5 sm:p-6">
        <DroneForm drone={profile.drone} specs={parseSpecs(profile.drone.specs)} imageUrl={profile.imageUrl} />
      </Card>
    </PageBody>
  );
}
