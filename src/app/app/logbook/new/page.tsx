import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { getLogbook } from "@/lib/data/logbook";
import { FlightForm } from "../flight-form";

export const metadata: Metadata = { title: "Log a flight" };

export default async function NewFlightPage({ searchParams }: PageProps<"/app/logbook/new">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  if (ws.mode === "demo") redirect("/app/logbook");
  const { drones } = await getLogbook(ws);
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="Log a flight" description="Record a flight you've already flown." />
      <Card className="mt-6 p-5 sm:p-6">
        <FlightForm drones={drones} defaultDrone={typeof sp.drone === "string" ? sp.drone : undefined} defaultPilot={ws.user.name} />
      </Card>
    </PageBody>
  );
}
