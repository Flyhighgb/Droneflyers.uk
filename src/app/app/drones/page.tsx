import Link from "next/link";
import type { Metadata } from "next";
import { Archive, Plane, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { getWorkspace } from "@/lib/workspace";
import { droneName, listDrones } from "@/lib/data/drones";
import { classMarkLabel, STATUS_BADGE } from "@/lib/drone-specs";
import { getPlan } from "@/lib/plans";
import { cn, formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "Drones" };

export default async function DronesPage({ searchParams }: PageProps<"/app/drones">) {
  const sp = await searchParams;
  const archived = sp.view === "archived";
  const ws = await getWorkspace();
  const { drones, error } = await listDrones(ws, { archived });
  const limit = getPlan(ws.tier).limits.drones;
  const atLimit = !archived && limit !== null && drones.length >= limit;

  return (
    <PageBody>
      <PageHeader
        eyebrow={ws.mode === "demo" ? <DataBadge mode="demo" /> : undefined}
        title="Drones"
        description="Your aircraft, their history, batteries and maintenance."
        actions={
          atLimit ? (
            <Button asChild variant="secondary" size="sm">
              <Link href="/pricing">Upgrade to add more drones</Link>
            </Button>
          ) : (
            <Button asChild size="sm" disabled={ws.mode === "demo"}>
              <Link href="/app/drones/new">
                <Plus /> Add drone
              </Link>
            </Button>
          )
        }
      />
      {sp.deleted && <FormMessage tone="success" className="mt-6">Aircraft deleted.</FormMessage>}
      {error && <FormMessage tone="error" className="mt-6">{error}</FormMessage>}
      {atLimit && (
        <FormMessage tone="info" className="mt-6">
          Free Flyer includes {limit} active drone. Archive it to register a different aircraft, or upgrade to Pro for unlimited drones.
        </FormMessage>
      )}

      <nav className="mt-6 flex gap-1 border-b border-line text-[13px]" aria-label="Drone views">
        {[
          { href: "/app/drones", label: "Active", on: !archived },
          { href: "/app/drones?view=archived", label: "Archived", on: archived },
        ].map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.on ? "page" : undefined} className={cn("-mb-px border-b-2 px-3 py-2.5", t.on ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}>
            {t.label}
          </Link>
        ))}
      </nav>

      {drones.length === 0 ? (
        <Card className="mt-6">
          <EmptyState
            icon={archived ? Archive : Plane}
            title={archived ? "No archived aircraft" : "Register your first drone"}
            description={archived ? "Aircraft you archive keep their history and appear here." : "Add your aircraft to track flight hours, batteries and maintenance, and to get weather assessments against your own limits."}
            action={
              !archived && ws.mode === "live" ? (
                <Button asChild size="sm">
                  <Link href="/app/drones/new">
                    <Plus /> Add drone
                  </Link>
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {drones.map((d) => {
            const badge = STATUS_BADGE[d.status];
            return (
              <Link key={d.id} href={`/app/drones/${d.id}`} className="group">
                <Card className="overflow-hidden transition-[border-color,transform] group-hover:-translate-y-0.5 group-hover:border-line-strong">
                  <div className="relative flex aspect-[16/8] items-center justify-center overflow-hidden border-b border-line bg-gradient-to-br from-surface-3 to-surface-2">
                    {d.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={d.imageUrl} alt="" className="size-full object-cover" />
                    ) : (
                      <>
                        <div className="absolute inset-0 bg-grid opacity-60 mask-radial" aria-hidden />
                        <Plane className="relative size-9 text-[#8fb3ff]/70" strokeWidth={1.25} />
                      </>
                    )}
                    <Badge tone={badge.tone} className="absolute right-3 top-3">{badge.label}</Badge>
                  </div>
                  <div className="p-5">
                    <p className="truncate font-medium">{droneName(d)}</p>
                    <p className="truncate text-[12.5px] text-muted">
                      {d.nickname ? `${d.manufacturer} ${d.model} · ` : ""}
                      {classMarkLabel(d.class_mark)}
                    </p>
                    <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-[12px]">
                      <div>
                        <dt className="text-subtle">Flight time</dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-ink-2">{formatDuration(d.minutes)}</dd>
                      </div>
                      <div>
                        <dt className="text-subtle">Flights</dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-ink-2">{d.flights}</dd>
                      </div>
                      <div>
                        <dt className="text-subtle">Last flown</dt>
                        <dd className="mt-0.5 font-medium text-ink-2">{d.lastFlown ? new Date(d.lastFlown).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "Never"}</dd>
                      </div>
                    </dl>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </PageBody>
  );
}
