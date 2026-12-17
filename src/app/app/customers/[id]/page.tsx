import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, BriefcaseBusiness, Mail, Phone, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody } from "@/components/app/page-header";
import { StatTile } from "@/components/app/view-tabs";
import { getWorkspace } from "@/lib/workspace";
import { getCustomer } from "@/lib/data/business";
import { hasFeature } from "@/lib/plans";
import { customerAddress, jobStatusMeta } from "@/lib/business";
import { formatPence } from "@/lib/maintenance";
import { formatUkTime } from "@/lib/time";
import { CustomerMenu } from "../customer-menu";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: PageProps<"/app/customers/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  const found = await getCustomer(ws, id);
  if (!found) notFound();
  const { customer: c, jobs } = found;
  const canWrite = !demo && hasFeature(ws.tier, "customers");
  const canJobs = !demo && hasFeature(ws.tier, "jobs");
  const address = customerAddress(c);
  const completed = jobs.filter((j) => j.status === "completed");
  const quoted = completed.reduce((s, j) => s + (j.quote_pence ?? 0), 0);

  return (
    <PageBody>
      <Link href="/app/customers" className="inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-3.5" /> Customers
      </Link>
      {sp.saved && <FormMessage tone="success" className="mt-4">Customer saved.</FormMessage>}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{c.name}</h1>
            {demo && <DataBadge mode="demo" />}
          </div>
          {c.company && <p className="mt-1 text-[14px] text-muted">{c.company}</p>}
        </div>
        {canWrite && (
          <div className="flex gap-2">
            <CustomerMenu id={c.id} name={c.name} jobs={jobs.length} />
          </div>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile label="Jobs" value={jobs.length} />
        <StatTile label="Completed" value={completed.length} />
        <StatTile label="Quoted value of completed jobs" value={formatPence(quoted) ?? "£0.00"} hint="From the quotes you recorded" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Job history</CardTitle>
              <CardDescription>All jobs for this customer</CardDescription>
            </div>
            {canJobs && (
              <Button asChild size="sm" variant="secondary">
                <Link href={`/app/jobs/new?customer=${c.id}`}>
                  <Plus /> New job
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {jobs.length ? (
              <ul className="divide-y divide-line">
                {jobs.map((j) => {
                  const st = jobStatusMeta(j.status);
                  return (
                    <li key={j.id}>
                      <Link href={`/app/jobs/${j.id}`} className="flex flex-col gap-1 py-3 text-[13.5px] hover:text-ink sm:flex-row sm:items-center sm:gap-4">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-ink">{j.title}</span>
                          <span className="text-[12.5px] text-muted">
                            {j.scheduled_start ? formatUkTime(j.scheduled_start, { day: "numeric", month: "short", year: "numeric" }) : "No date"}
                            {j.location_label ? ` · ${j.location_label}` : ""}
                          </span>
                        </span>
                        <span className="flex items-center gap-3">
                          {j.quote_pence != null && <span className="tabular-nums text-muted">{formatPence(j.quote_pence)}</span>}
                          <Badge tone={st.tone}>{st.label}</Badge>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState compact icon={BriefcaseBusiness} title="No jobs yet" description="Jobs you create for this customer appear here." />
            )}
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-[13.5px]">
              {c.email && (
                <a href={`mailto:${c.email}`} className="flex items-center gap-2 text-[#8fb3ff] hover:text-cyan">
                  <Mail className="size-4" /> {c.email}
                </a>
              )}
              {c.phone && (
                <a href={`tel:${c.phone.replace(/\s+/g, "")}`} className="flex items-center gap-2 text-[#8fb3ff] hover:text-cyan">
                  <Phone className="size-4" /> {c.phone}
                </a>
              )}
              {address && <p className="text-ink-2">{address}</p>}
              {!c.email && !c.phone && !address && <p className="text-subtle">No contact details recorded.</p>}
            </CardContent>
          </Card>
          {c.notes && (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap text-[13.5px] text-ink-2">{c.notes}</CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageBody>
  );
}
