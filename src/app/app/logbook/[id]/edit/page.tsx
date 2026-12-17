import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { getFlight, getLogbook } from "@/lib/data/logbook";
import { FlightForm } from "../../flight-form";

export const metadata: Metadata = { title: "Edit flight" };

export default async function EditFlightPage({ params }: PageProps<"/app/logbook/[id]/edit">) {
  const { id } = await params;
  const ws = await getWorkspace();
  const flight = await getFlight(ws, id);
  if (!flight) notFound();
  const { drones } = await getLogbook(ws);
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="Edit flight" />
      <Card className="mt-6 p-5 sm:p-6">
        <FlightForm flight={flight} drones={drones} defaultPilot={ws.user.name} />
      </Card>
    </PageBody>
  );
}
