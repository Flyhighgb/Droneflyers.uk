import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { JobForm } from "../job-form";
import { jobFormData, jobValues } from "../form-data";

export const metadata: Metadata = { title: "New job" };

export default async function NewJobPage({ searchParams }: PageProps<"/app/jobs/new">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "jobs")) redirect("/app/jobs");
  const data = await jobFormData(ws);
  const customer = typeof sp.customer === "string" && data.customers.some((c) => c.id === sp.customer) ? sp.customer : "";
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="New job" description="Only a title is needed for an enquiry. Add dates, location and aircraft as the job firms up." />
      <Card className="mt-6 p-5 sm:p-6">
        <JobForm initial={jobValues(null, customer)} {...data} />
      </Card>
    </PageBody>
  );
}
