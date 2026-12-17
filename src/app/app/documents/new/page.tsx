import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { listJobOptions, listMissionOptions, listTemplates } from "@/lib/data/business";
import { listDroneOptions } from "@/lib/data/drones";
import { docKindLabel, parseTemplate } from "@/lib/documents/schema";
import { NewDocumentForm } from "../new-document-form";

export const metadata: Metadata = { title: "New document" };

export default async function NewDocumentPage({ searchParams }: PageProps<"/app/documents/new">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "documents")) redirect("/app/documents");
  const [templates, jobs, missions, drones] = await Promise.all([listTemplates(ws), listJobOptions(ws), listMissionOptions(ws), listDroneOptions(ws)]);
  const usable = templates.filter((t) => parseTemplate(t.schema).length > 0);
  const pick = (v: unknown, list: { id: string }[]) => (typeof v === "string" && list.some((x) => x.id === v) ? v : "");
  const byKind = typeof sp.kind === "string" ? (usable.find((t) => !t.system && t.kind === sp.kind) ?? usable.find((t) => t.kind === sp.kind)) : undefined;
  const template = pick(sp.template, usable) || byKind?.id || "";
  const job = pick(sp.job, jobs);
  const t = usable.find((x) => x.id === template);
  const jobName = jobs.find((j) => j.id === job)?.name;
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="New document" description="Choose a template, then fill it in. You can save drafts and export a PDF at any time." />
      <Card className="mt-6 p-5 sm:p-6">
        <NewDocumentForm
          templates={usable.map((x) => ({ id: x.id, name: x.name, system: x.system, kindLabel: docKindLabel(x.kind) }))}
          jobs={jobs}
          missions={missions}
          drones={drones.map((d) => ({ id: d.id, name: d.name }))}
          initial={{
            template_id: template,
            job_id: job,
            mission_id: pick(sp.mission, missions),
            drone_id: pick(sp.drone, drones),
            title: t ? `${t.name}${jobName ? `: ${jobName.split(" · ")[0]}` : ""}`.slice(0, 160) : "",
          }}
        />
      </Card>
    </PageBody>
  );
}
