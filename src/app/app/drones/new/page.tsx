import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { DroneForm } from "../drone-form";

export const metadata: Metadata = { title: "Add drone" };

export default async function NewDronePage() {
  const ws = await getWorkspace();
  if (ws.mode === "demo") redirect("/app/drones");
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="Add drone" description="Only manufacturer and model are required. You can fill in the rest later." />
      <Card className="mt-6 p-5 sm:p-6">
        <DroneForm />
      </Card>
    </PageBody>
  );
}
