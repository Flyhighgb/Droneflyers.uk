import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarRange, FileText, Mail, Paperclip, Phone, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody } from "@/components/app/page-header";
import { DetailRow } from "@/components/app/view-tabs";
import { getWorkspace } from "@/lib/workspace";
import { getJob } from "@/lib/data/business";
import { listDroneOptions } from "@/lib/data/drones";
import { hasFeature } from "@/lib/plans";
import { jobStatusMeta } from "@/lib/business";
import { formatPence } from "@/lib/maintenance";
import { MISSION_STATUS } from "@/lib/missions";
import { docKindLabel } from "@/lib/documents/schema";
import { formatCoords } from "@/lib/location";
import { formatUkTime } from "@/lib/time";
import { JobMenu, JobStatusControl } from "../job-controls";
import { FileRow, FileUpload } from "@/components/app/file-upload";

export const metadata: Metadata = { title: "Job" };

const when = (iso: string | null) => (iso ? `${formatUkTime(iso, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK` : null);

export default async function JobPage({ params, searchParams }: PageProps<"/app/jobs/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const found = await getJob(ws, id);
  if (!found) notFound();
  const { job: j, customer, missions, documents, files } = found;
  const drones = await listDroneOptions(ws);
  const canWrite = !demo && hasFeature(ws.tier, "jobs");
  const canMissions = !demo && hasFeature(ws.tier, "missions");
  const canDocs = !demo && hasFeature(ws.tier, "documents");
  const st = jobStatusMeta(j.status);
  const aircraft = j.drone_ids.map((d) => drones.find((x) => x.id === d)?.name ?? "Archived aircraft");

  return (
    <PageBody>
      <Link href="/app/jobs" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Jobs
      </Link>
      {sp.saved && <FormMessage tone="success" className="mt-4">Job saved.</FormMessage>}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{j.title}</h1>
            {!canWrite && <Badge tone={st.tone}>{st.label}</Badge>}
            {demo && <DataBadge mode="demo" />}
          </div>
          <p className="mt-1 text-[14px] text-muted">
            {customer ? (
              <Link href={`/app/customers/${customer.id}`} className="hover:text-ink">
                {customer.name}
                {customer.company ? ` · ${customer.company}` : ""}
              </Link>
            ) : (
              "No customer"
            )}
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <JobStatusControl id={j.id} status={j.status} />
            <JobMenu id={j.id} title={j.title} files={files.length} />
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Brief</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-[13.5px]">
              <div>
                <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-subtle">Requirements</p>
                <p className="mt-1 whitespace-pre-wrap text-ink-2">{j.requirements || <span className="text-subtle">None recorded.</span>}</p>
              </div>
              {j.notes && (
                <div>
                  <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-subtle">Notes</p>
                  <p className="mt-1 whitespace-pre-wrap text-ink-2">{j.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Missions</CardTitle>
                <CardDescription>Flights planned for this job, each with its own flight check</CardDescription>
              </div>
              {canMissions && (
                <Button asChild size="sm" variant="secondary">
                  <Link href={`/app/missions/new?job=${j.id}`}>
                    <Plus /> Plan mission
                  </Link>
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {missions.length ? (
                <ul className="divide-y divide-line">
                  {missions.map((m) => (
                    <li key={m.id}>
                      <Link href={`/app/missions/${m.id}`} className="flex items-center gap-3 py-2.5 text-[13.5px] hover:text-ink">
                        <span className="min-w-0 flex-1 truncate">{m.name}</span>
                        <span className="hidden text-muted sm:inline">{when(m.scheduled_start) ?? "No date"}</span>
                        <Badge tone={MISSION_STATUS[m.status].tone}>{MISSION_STATUS[m.status].label}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={CalendarRange} title="No missions yet" description="Plan a mission from this job to run a flight check and work through a checklist." />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Documents</CardTitle>
                <CardDescription>Site and risk assessments, checklists and reports</CardDescription>
              </div>
              {canDocs && (
                <Button asChild size="sm" variant="secondary">
                  <Link href={`/app/documents/new?job=${j.id}`}>
                    <Plus /> New document
                  </Link>
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {documents.length ? (
                <ul className="divide-y divide-line">
                  {documents.map((d) => (
                    <li key={d.id}>
                      <Link href={`/app/documents/${d.id}`} className="flex items-center gap-3 py-2.5 text-[13.5px] hover:text-ink">
                        <span className="min-w-0 flex-1 truncate">{d.title}</span>
                        <span className="hidden text-muted sm:inline">{docKindLabel(d.kind)}</span>
                        <Badge tone={d.status === "final" ? "ok" : "neutral"}>{d.status === "final" ? "Final" : "Draft"}</Badge>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={FileText} title="No documents yet" description="Create a site assessment, risk assessment or client report for this job." />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Deliverables</CardTitle>
                <CardDescription>Files for the client, stored privately (up to 50 MB each)</CardDescription>
              </div>
              {canDocs && <FileUpload link={{ job_id: j.id }} />}
            </CardHeader>
            <CardContent>
              {files.length ? (
                <ul className="divide-y divide-line">
                  {files.map((f) => (
                    <FileRow key={f.id} id={f.id} name={f.file.name} size={f.file.size} created={formatUkTime(f.created_at, { day: "numeric", month: "short", year: "numeric" })} canDelete={canDocs} />
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={Paperclip} title="No files yet" description={demo ? "Uploads are disabled in the demo workspace." : "Upload photos, reports, videos or data for this job."} />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="pt-2">
              <dl className="divide-y divide-line">
                <DetailRow k="Starts" v={when(j.scheduled_start)} />
                <DetailRow k="Ends" v={when(j.scheduled_end)} />
                <DetailRow k="Location" v={j.location_label ? `${j.location_label}${j.latitude != null && j.longitude != null && j.location_label !== formatCoords(j.latitude, j.longitude) ? ` (${formatCoords(j.latitude, j.longitude)})` : ""}` : null} />
                <DetailRow k="Aircraft" v={aircraft.length ? aircraft.join(", ") : null} />
                <DetailRow k="Quote" v={formatPence(j.quote_pence)} />
              </dl>
            </CardContent>
          </Card>
          {customer && (
            <Card>
              <CardHeader>
                <CardTitle>Customer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-[13.5px]">
                <Link href={`/app/customers/${customer.id}`} className="block font-medium hover:text-[#8fb3ff]">
                  {customer.name}
                </Link>
                {customer.email && (
                  <a href={`mailto:${customer.email}`} className="flex items-center gap-2 text-[#8fb3ff] hover:text-cyan">
                    <Mail className="size-4" /> {customer.email}
                  </a>
                )}
                {customer.phone && (
                  <a href={`tel:${customer.phone.replace(/\s+/g, "")}`} className="flex items-center gap-2 text-[#8fb3ff] hover:text-cyan">
                    <Phone className="size-4" /> {customer.phone}
                  </a>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageBody>
  );
}
