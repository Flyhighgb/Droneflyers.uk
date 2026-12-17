import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, Download, FileDown, Lock, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { HoursByMonthChart } from "@/components/dashboard/charts";
import { getWorkspace } from "@/lib/workspace";
import { FREE_HISTORY_LIMIT, getLogbook } from "@/lib/data/logbook";
import { hoursByMonth, totals } from "@/lib/data/dashboard";
import { hasFeature } from "@/lib/plans";
import { formatDuration } from "@/lib/utils";
import { FlightRowActions } from "./flight-row-actions";

export const metadata: Metadata = { title: "Logbook" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

export default async function LogbookPage({ searchParams }: PageProps<"/app/logbook">) {
  const sp = await searchParams;
  const filters = { drone: str(sp.drone), from: str(sp.from), to: str(sp.to) };
  const ws = await getWorkspace();
  const { flights, drones, truncated, totalCount, error } = await getLogbook(ws, filters);
  const t = totals(flights);
  const monthly = hoursByMonth(flights, 12);
  const names = new Map(drones.map((d) => [d.id, d.name]));
  const byDrone = [...drones, { id: "", name: "No aircraft", archived: false }]
    .map((d) => {
      const f = flights.filter((x) => (x.drone_id ?? "") === d.id);
      return { ...d, flights: f.length, minutes: f.reduce((s, x) => s + x.duration_min, 0) };
    })
    .filter((d) => d.flights > 0)
    .sort((a, b) => b.minutes - a.minutes);
  const max = Math.max(1, ...byDrone.map((d) => d.minutes));
  const canExport = ws.mode === "demo" || hasFeature(ws.tier, "reports");
  const qs = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]).toString();
  const filtered = Boolean(filters.drone || filters.from || filters.to);

  return (
    <PageBody>
      <PageHeader
        eyebrow={ws.mode === "demo" ? <DataBadge mode="demo" /> : undefined}
        title="Logbook"
        description="Every flight you've recorded, with totals calculated automatically."
        actions={
          <>
            {canExport ? (
              <>
                <Button asChild variant="secondary" size="sm">
                  <a href={`/app/logbook/export?format=csv${qs ? `&${qs}` : ""}`} download>
                    <Download /> CSV
                  </a>
                </Button>
                <Button asChild variant="secondary" size="sm">
                  <a href={`/app/logbook/export?format=pdf${qs ? `&${qs}` : ""}`} download>
                    <FileDown /> PDF
                  </a>
                </Button>
              </>
            ) : (
              <Button asChild variant="secondary" size="sm">
                <Link href="/pricing">
                  <Lock /> Exports with Pro
                </Link>
              </Button>
            )}
            {ws.mode === "live" && (
              <Button asChild size="sm">
                <Link href="/app/logbook/new">
                  <Plus /> Log flight
                </Link>
              </Button>
            )}
          </>
        }
      />
      {sp.saved && <FormMessage tone="success" className="mt-6">Flight {sp.saved === "updated" ? "updated" : "added to your logbook"}.</FormMessage>}
      {error && <FormMessage tone="error" className="mt-6">{error}</FormMessage>}
      {truncated && (
        <FormMessage tone="info" className="mt-6">
          Free Flyer shows your {FREE_HISTORY_LIMIT} most recent flights ({totalCount} recorded). Nothing is deleted: upgrade to Pro to see your full history and export reports.
        </FormMessage>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Total flight time", formatDuration(t.minutes)],
          ["Flights", String(t.flights)],
          ["Average flight", formatDuration(t.average)],
          ["Aircraft flown", String(byDrone.filter((d) => d.id).length)],
        ].map(([k, v]) => (
          <Card key={k} className="p-4">
            <p className="text-[12px] text-muted">{k}</p>
            <p className="mt-1.5 text-[24px] font-semibold tabular-nums tracking-tight">{v}</p>
          </Card>
        ))}
      </div>

      {flights.length > 0 && (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div>
                <CardTitle>Monthly flying activity</CardTitle>
                <CardDescription>Hours flown per month, last 12 months{filtered ? " (filtered)" : ""}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <HoursByMonthChart data={monthly} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Flight hours by aircraft</CardTitle>
                <CardDescription>{filtered ? "For the current filter" : "All flights shown"}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3.5">
                {byDrone.map((d) => (
                  <li key={d.id || "none"} className="text-[13px]">
                    <div className="flex justify-between gap-3">
                      <span className="truncate text-ink-2">{d.name}</span>
                      <span className="shrink-0 tabular-nums text-muted">
                        {formatDuration(d.minutes)} · {d.flights}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${(d.minutes / max) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="mt-4">
        <form className="flex flex-wrap items-end gap-3 border-b border-line p-4" action="/app/logbook">
          <div className="flex min-w-44 flex-1 flex-col gap-1.5">
            <Label htmlFor="f-drone">Aircraft</Label>
            <NativeSelect id="f-drone" name="drone" defaultValue={filters.drone ?? ""} className="h-9">
              <option value="">All aircraft</option>
              {drones.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-from">From</Label>
            <Input id="f-from" name="from" type="date" defaultValue={filters.from} className="h-9" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="f-to">To</Label>
            <Input id="f-to" name="to" type="date" defaultValue={filters.to} className="h-9" />
          </div>
          <Button type="submit" variant="secondary" size="sm" className="h-9">
            Apply
          </Button>
          {filtered && (
            <Button asChild variant="ghost" size="sm" className="h-9">
              <Link href="/app/logbook">Clear</Link>
            </Button>
          )}
        </form>
        {flights.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title={filtered ? "No flights match these filters" : "Your logbook is empty"}
            description={filtered ? "Try a different aircraft or date range." : "Record your first flight. Totals, charts and reports build up automatically."}
            action={
              !filtered && ws.mode === "live" ? (
                <Button asChild size="sm">
                  <Link href="/app/logbook/new">
                    <Plus /> Log flight
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-[13px]">
              <thead className="text-[11.5px] text-subtle">
                <tr className="border-b border-line">
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Aircraft</th>
                  <th className="px-4 py-2.5 font-medium">Location</th>
                  <th className="px-4 py-2.5 font-medium">Purpose</th>
                  <th className="px-4 py-2.5 font-medium">Pilot</th>
                  <th className="px-4 py-2.5 text-right font-medium">Duration</th>
                  <th className="w-12 px-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {flights.map((f) => {
                  const d = new Date(f.started_at);
                  const date = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });
                  return (
                    <tr key={f.id} className="transition-colors hover:bg-white/[0.02]">
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="text-ink-2">{date}</span>
                        <span className="ml-2 text-subtle">{d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" })}</span>
                      </td>
                      <td className="px-4 py-3">{f.drone_id ? (names.get(f.drone_id) ?? "Deleted aircraft") : <span className="text-subtle">None</span>}</td>
                      <td className="max-w-56 truncate px-4 py-3 text-ink-2" title={f.location_label ?? undefined}>
                        {f.location_label ?? <span className="text-subtle">Not recorded</span>}
                      </td>
                      <td className="px-4 py-3 text-muted">{f.purpose ?? "—"}</td>
                      <td className="px-4 py-3 text-muted">{f.pilot_name ?? "—"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatDuration(f.duration_min)}</td>
                      <td className="px-2 py-2 text-right">{ws.mode === "live" && <FlightRowActions id={f.id} label={`${date}, ${formatDuration(f.duration_min)}`} />}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </PageBody>
  );
}
