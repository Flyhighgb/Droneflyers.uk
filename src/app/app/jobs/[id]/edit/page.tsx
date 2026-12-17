import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { getJob } from "@/lib/data/business";
import { JobForm } from "../../job-form";
import { jobFormData, jobValues } from "../../form-data";

export const metadata: Metadata = { title: "Edit job" };

export default async function EditJobPage({ params }: PageProps<"/app/jobs/[id]/edit">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "jobs")) redirect(`/app/jobs/${id}`);
  const [found, data] = await Promise.all([getJob(ws, id), jobFormData(ws)]);
  if (!found) notFound();
  // Keep archived aircraft already on the job selectable so saving doesn't drop them silently.
  const extra = found.job.drone_ids.filter((d) => !data.drones.some((x) => x.id === d)).map((d) => ({ id: d, name: "Archived aircraft" }));
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title={`Edit ${found.job.title}`} />
      <Card className="mt-6 p-5 sm:p-6">
        <JobForm initial={jobValues(found.job)} {...data} drones={[...data.drones, ...extra]} />
      </Card>
    </PageBody>
  );
}
