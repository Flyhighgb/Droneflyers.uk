import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, FileDown, Lock, RotateCw } from "lucide-react";
import { hasFeature } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { BriefingView } from "@/components/flight-check/briefing-view";
import { FormMessage } from "@/components/ui/form-message";
import { getWorkspace } from "@/lib/workspace";
import { getCheck } from "@/lib/data/flight-checks";
import { briefingFromRecord } from "@/lib/flight-check";
import { formatUkTime, utcToZoned } from "@/lib/time";

export const metadata: Metadata = { title: "Flight briefing" };

export default async function FlightCheckPage({ params }: PageProps<"/app/flight-checker/[id]">) {
  const { id } = await params;
  const ws = await getWorkspace();
  const check = await getCheck(ws, id);
  if (!check) notFound();
  const briefing = briefingFromRecord(check);
  const when = utcToZoned(new Date(check.planned_start));
  const rerun = new URLSearchParams({
    lat: String(check.latitude),
    lon: String(check.longitude),
    label: check.location_label ?? "",
    date: when.date,
    time: when.time,
    height: String(check.planned_height_m ?? 60),
    ...(check.drone_id ? { drone: check.drone_id } : {}),
  });

  return (
    <PageBody>
      <Link href="/app/flight-checker" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Flight checker
      </Link>
      <PageHeader
        title={check.location_label ?? "Flight briefing"}
        description={`Briefing for ${formatUkTime(check.planned_start, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} UK time. Results reflect the data available when the check ran.`}
        actions={
          <>
            {hasFeature(ws.tier, "advanced_briefings") ? (
              <Button asChild variant="secondary" size="sm">
                <a href={`/app/flight-checker/${check.id}/pdf`} download>
                  <FileDown /> PDF
                </a>
              </Button>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href="/pricing">
                  <Lock /> PDF with Pro
                </Link>
              </Button>
            )}
            {check.mission_id && (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/app/missions/${check.mission_id}`}>Mission</Link>
              </Button>
            )}
            <Button asChild variant="secondary" size="sm">
              <Link href={`/app/flight-checker?${rerun}`}>
                <RotateCw /> Check again
              </Link>
            </Button>
          </>
        }
      />
      <div className="mt-6">
        {briefing ? (
          <BriefingView
            briefing={briefing}
            meta={{ label: check.location_label ?? "", lat: check.latitude, lon: check.longitude, plannedStart: check.planned_start, heightM: check.planned_height_m, recordedAt: check.created_at, id: check.id }}
          />
        ) : (
          <FormMessage tone="error">This check was recorded in an older format and can&apos;t be displayed.</FormMessage>
        )}
      </div>
    </PageBody>
  );
}
