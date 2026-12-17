import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { listDroneOptions } from "@/lib/data/drones";
import { listLocations } from "@/lib/data/locations";
import { getJob, listJobOptions } from "@/lib/data/business";
import { todayUk, utcToZoned } from "@/lib/time";
import { MissionForm } from "../mission-form";
import { formValues } from "../form-values";

export const metadata: Metadata = { title: "New mission" };

export default async function NewMissionPage({ searchParams }: PageProps<"/app/missions/new">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !hasFeature(ws.tier, "missions")) redirect("/app/missions");
  const withJobs = hasFeature(ws.tier, "jobs");
  const [drones, { locations, canSave, limitNote }, jobs, fromJob] = await Promise.all([
    listDroneOptions(ws),
    listLocations(ws),
    withJobs ? listJobOptions(ws) : [],
    withJobs && typeof sp.job === "string" ? getJob(ws, sp.job) : null,
  ]);
  const initial = formValues();
  if (fromJob) {
    // Start from the job's details; the pilot reviews everything before saving.
    const j = fromJob.job;
    const when = j.scheduled_start ? utcToZoned(new Date(j.scheduled_start)) : null;
    Object.assign(initial, {
      name: j.title.slice(0, 140),
      job_id: j.id,
      date: when && when.date >= todayUk() ? when.date : "",
      time: when && when.date >= todayUk() ? when.time : "",
      drone_id: j.drone_ids.find((d) => drones.some((x) => x.id === d)) ?? "",
      location: j.latitude != null && j.longitude != null ? { lat: j.latitude, lon: j.longitude, label: j.location_label ?? "Job location" } : null,
      objectives: j.requirements ?? "",
    });
  }
  return (
    <PageBody className="max-w-5xl">
      <PageHeader title="New mission" description="Only a name is needed for a draft. Add the date, time and place to plan it." />
      <Card className="mt-6 p-5 sm:p-6">
        <MissionForm initial={initial} jobs={jobs} drones={drones.map((d) => ({ id: d.id, name: d.name }))} saved={locations} canSave={canSave} limitNote={limitNote} minDate={todayUk()} />
      </Card>
    </PageBody>
  );
}
