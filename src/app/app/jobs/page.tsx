import Link from "next/link";
import type { Metadata } from "next";
import { BriefcaseBusiness, CalendarDays, MapPin, Plus, User } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FeatureLocked } from "@/components/app/feature-locked";
import { ViewTabs } from "@/components/app/view-tabs";
import { getWorkspace } from "@/lib/workspace";
import { listJobs, type JobView } from "@/lib/data/business";
import { hasFeature, minTierFor } from "@/lib/plans";
import { JOB_STATUSES, jobStatusMeta } from "@/lib/business";
import { formatPence } from "@/lib/maintenance";
import { formatUkTime } from "@/lib/time";

export const metadata: Metadata = { title: "Jobs" };

const DESCRIPTION = "Commercial work from first enquiry to completion, with schedule, site, aircraft and deliverables.";

export default async function JobsPage({ searchParams }: PageProps<"/app/jobs">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const demo = ws.mode === "demo";
  if (!demo && !hasFeature(ws.tier, "jobs"))
    return (
      <PageBody>
        <PageHeader title="Jobs" description={DESCRIPTION} />
        <FeatureLocked title="Job management" plan={minTierFor("jobs").name}>
          Track jobs through enquiry, quote, schedule and completion. Link customers, aircraft, missions, documents and deliverables to each job.
        </FeatureLocked>
      </PageBody>
    );
  const view: JobView = sp.view === "completed" ? "completed" : sp.view === "all" ? "all" : "active";
  const [{ jobs, error }, active] = await Promise.all([listJobs(ws, view), view === "active" ? null : listJobs(ws, "active")]);
  const activeJobs = view === "active" ? jobs : (active?.jobs ?? []);
  const pipeline = JOB_STATUSES.slice(0, 4).map((s) => ({ ...s, count: activeJobs.filter((j) => j.status === s.value).length }));

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Jobs"
        description={DESCRIPTION}
        actions={
          !demo && (
            <Button asChild size="sm">
              <Link href="/app/jobs/new">
                <Plus /> New job
              </Link>
            </Button>
          )
        }
      />
      {sp.deleted && <FormMessage tone="success" className="mt-6">Job deleted.</FormMessage>}
      {error && <FormMessage tone="error" className="mt-6">{error}</FormMessage>}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {pipeline.map((p) => (
          <div key={p.value} className="rounded-xl border border-line bg-surface p-4 shadow-card">
            <Badge tone={p.tone}>{p.label}</Badge>
            <p className="mt-2 text-[22px] font-semibold tabular-nums">{p.count}</p>
          </div>
        ))}
      </div>

      <ViewTabs
        label="Job views"
        tabs={[
          { href: "/app/jobs", label: "Active", on: view === "active" },
          { href: "/app/jobs?view=completed", label: "Completed and cancelled", on: view === "completed" },
          { href: "/app/jobs?view=all", label: "All", on: view === "all" },
        ]}
      />

      {jobs.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon={BriefcaseBusiness}
            title={view === "active" ? "No active jobs" : "No jobs here yet"}
            description="Create a job for each piece of client work, from the first enquiry onwards."
            action={
              !demo && (
                <Button asChild size="sm">
                  <Link href="/app/jobs/new">
                    <Plus /> New job
                  </Link>
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <Card className="mt-4 divide-y divide-line">
          {jobs.map((j) => {
            const st = jobStatusMeta(j.status);
            return (
              <Link key={j.id} href={`/app/jobs/${j.id}`} className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-white/[0.02] sm:flex-row sm:items-center sm:gap-4">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{j.title}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted">
                    <span className="flex items-center gap-1">
                      <User className="size-3.5" /> {j.customerName ?? "No customer"}
                    </span>
                    <span className="flex items-center gap-1">
                      <CalendarDays className="size-3.5" />
                      {j.scheduled_start ? formatUkTime(j.scheduled_start, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Not scheduled"}
                    </span>
                    {j.location_label && (
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3.5" /> {j.location_label}
                      </span>
                    )}
                  </span>
                </span>
                <span className="flex items-center gap-3">
                  {j.quote_pence != null && <span className="text-[13px] tabular-nums text-muted">{formatPence(j.quote_pence)}</span>}
                  <Badge tone={st.tone}>{st.label}</Badge>
                </span>
              </Link>
            );
          })}
        </Card>
      )}
    </PageBody>
  );
}
