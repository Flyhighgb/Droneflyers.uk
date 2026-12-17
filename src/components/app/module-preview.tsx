import Link from "next/link";
import { ArrowLeft, CheckCircle2, Construction, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageBody, PageHeader } from "./page-header";
import { NAV_SECTIONS, ADMIN_ITEM, type NavItem } from "./nav-config";
import { getWorkspace } from "@/lib/workspace";
import { hasFeature, minTierFor } from "@/lib/plans";

export const MODULE_COPY: Record<string, { summary: string; coming: string[]; why: string }> = {
  "/app/flight-checker": {
    summary: "Search a UK postcode or pick a point on the map, choose date, time, aircraft and height, and get a structured briefing with sources and retrieval times.",
    coming: ["Postcode and address search with an interactive map", "Airspace, FRZ, temporary restriction and NOTAM sections, kept separate", "Weather for the planned time", "A saved record of every check: location, time, aircraft, sources, result and warnings"],
    why: "The full interface ships in Stage 2. Live UK aviation data is connected in Stage 3, once a properly licensed source is in place. We won't show airspace results from unverified data.",
  },
  "/app/weather": {
    summary: "Hourly wind, gusts, direction, temperature, rain, visibility, cloud and daylight, compared against limits you set for each aircraft.",
    coming: ["Hourly forecast charts", "Aircraft-specific assessment using your own limits", "Forecast confidence and data freshness"],
    why: "Ships in Stage 2. Live forecasts need a licensed weather provider. Until one is connected, this page will run in a clearly labelled demo mode.",
  },
  "/app/missions": {
    summary: "Plan missions with location, aircraft, time, height, duration, objectives, notes, flight check, weather review and pre-flight checklist.",
    coming: ["Calendar, list and map views", "Duplicate, complete and cancel missions", "Create logbook entries from completed missions"],
    why: "Ships in Stage 3, alongside live aviation data, so mission briefings use real checks rather than placeholders.",
  },
  "/app/logbook": {
    summary: "Record flights manually or from missions, with automatic totals, charts, and PDF and CSV exports.",
    coming: ["Add, edit and delete flight records", "Totals, averages and monthly activity", "PDF and CSV reports"],
    why: "Ships in Stage 2. The database tables and dashboard charts are already in place and fill up as soon as records exist.",
  },
  "/app/drones": {
    summary: "Register each aircraft with manufacturer, model, serial number, weight, class mark, warranty, operator details, specifications and a photo.",
    coming: ["Aircraft profile pages with history and total hours", "Archive and restore", "Secure image upload"],
    why: "Ships in Stage 2. The drones table, plan limits (one drone on Free) and secure storage bucket are already in place.",
  },
  "/app/batteries": {
    summary: "Track batteries, charge cycles, condition, notes and replacements, linked to aircraft.",
    coming: ["Battery statistics", "Maintenance reminders"],
    why: "Ships in Stage 4. Records are entered by you; FlightDesk does not read hardware telemetry.",
  },
  "/app/maintenance": {
    summary: "Record inspections, propeller and battery replacements, repairs and equipment issues, with reminders.",
    coming: ["Maintenance history per aircraft", "Due-date reminders and notifications"],
    why: "Ships in Stage 4.",
  },
  "/app/customers": {
    summary: "Customer records with contact details, addresses, notes and job history.",
    coming: ["Add and edit customers", "Job history per customer"],
    why: "Ships in Stage 4 as part of the Business Hub.",
  },
  "/app/jobs": {
    summary: "Jobs from enquiry to completion, with customer, location, schedule, aircraft, requirements, notes and deliverables.",
    coming: ["Statuses: enquiry, quoted, scheduled, in progress, completed, cancelled", "Scheduling and aircraft assignment"],
    why: "Ships in Stage 4 as part of the Business Hub.",
  },
  "/app/documents": {
    summary: "Editable site assessments, risk assessments, pre-flight checklists, operational notes, post-flight and client reports, with PDF export.",
    coming: ["Editable templates", "PDF export"],
    why: "Ships in Stage 4. Templates are a starting point and won't claim to satisfy every regulatory requirement.",
  },
  "/app/admin": {
    summary: "Users, subscriptions, revenue, usage, reported issues, integration health, failed jobs, feature access and audit logs.",
    coming: ["Operational monitoring for external APIs and stale data", "Audit log viewer"],
    why: "Ships in Stage 5. The audit log and integration status tables are already recording.",
  },
};

function findItem(href: string): NavItem | undefined {
  return [...NAV_SECTIONS.flatMap((s) => s.items), ADMIN_ITEM].find((i) => i.href === href);
}

export async function ModulePreview({ href, children }: { href: string; children?: React.ReactNode }) {
  const ws = await getWorkspace();
  const item = findItem(href)!;
  const copy = MODULE_COPY[href];
  const locked = item.feature ? !hasFeature(ws.tier, item.feature) : false;

  return (
    <PageBody>
      <PageHeader
        eyebrow={
          <div className="flex gap-2">
            {item.stage && (
              <Badge tone="neutral">
                <Construction /> Arrives in Stage {item.stage}
              </Badge>
            )}
            {locked && (
              <Badge tone="brand">
                <Lock /> {minTierFor(item.feature!).name}
              </Badge>
            )}
          </div>
        }
        title={item.label}
        description={copy.summary}
        actions={
          <Button asChild variant="secondary" size="sm">
            <Link href="/app">
              <ArrowLeft /> Dashboard
            </Link>
          </Button>
        }
      />
      {children}
      <div className="mt-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="relative overflow-hidden p-6 sm:p-8">
          <div className="absolute inset-0 bg-grid opacity-50 mask-radial" aria-hidden />
          <div className="relative">
            <span className="flex size-11 items-center justify-center rounded-xl border border-line-strong bg-surface-3 text-[#8fb3ff] shadow-card">
              <item.icon className="size-5" strokeWidth={1.75} />
            </span>
            <h2 className="mt-5 text-[17px] font-semibold">What this module will do</h2>
            <ul className="mt-4 space-y-3">
              {copy.coming.map((c) => (
                <li key={c} className="flex gap-3 text-[14px] text-ink-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-cyan" /> {c}
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card className="p-6">
          <h2 className="text-[14px] font-semibold">Why it isn&apos;t here yet</h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{copy.why}</p>
          {locked && (
            <>
              <h2 className="mt-6 text-[14px] font-semibold">Plan</h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
                Creating records here needs {minTierFor(item.feature!).name} or above. This is enforced by the database, not only by hiding buttons.
              </p>
              <Button asChild size="sm" variant="secondary" className="mt-4">
                <Link href="/pricing">Compare plans</Link>
              </Button>
            </>
          )}
        </Card>
      </div>
    </PageBody>
  );
}
