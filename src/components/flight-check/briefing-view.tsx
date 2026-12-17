import { AlertTriangle, CheckCircle2, CircleDashed, ClipboardCheck, ExternalLink, FlaskConical, Info, OctagonAlert, ShieldQuestion } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataBadge } from "@/components/ui/data-badge";
import { FlightMap } from "@/components/location/flight-map";
import { OUTCOME_COPY, REFERENCE_LINKS, type Briefing, type ItemStatus } from "@/lib/briefing";
import { formatCoords } from "@/lib/location";
import { formatUkTime } from "@/lib/time";
import { cn } from "@/lib/utils";

const ITEM: Record<ItemStatus, { icon: typeof Info; tone: "ok" | "caution" | "danger" | "neutral" | "brand"; label: string; color: string }> = {
  clear: { icon: CheckCircle2, tone: "ok", label: "None found", color: "text-ok" },
  caution: { icon: AlertTriangle, tone: "caution", label: "Caution", color: "text-caution" },
  restriction: { icon: OctagonAlert, tone: "danger", label: "Restriction", color: "text-danger" },
  unavailable: { icon: CircleDashed, tone: "neutral", label: "Not checked", color: "text-subtle" },
  manual: { icon: ClipboardCheck, tone: "brand", label: "Check yourself", color: "text-[#8fb3ff]" },
  info: { icon: Info, tone: "neutral", label: "Info", color: "text-muted" },
};

const OUTCOME_STYLE = {
  no_restriction_identified: "border-ok/30 bg-ok-soft text-ok",
  caution: "border-caution/30 bg-caution-soft text-caution",
  restriction_identified: "border-danger/30 bg-danger-soft text-danger",
  unavailable: "border-line-strong bg-surface-2 text-ink-2",
} as const;

const OUTCOME_ICON = {
  no_restriction_identified: CheckCircle2,
  caution: AlertTriangle,
  restriction_identified: OctagonAlert,
  unavailable: ShieldQuestion,
} as const;

export type BriefingMeta = { label: string; lat: number; lon: number; plannedStart: string; heightM: number | null; recordedAt: string | null; id?: string };

export function BriefingView({ briefing: b, meta }: { briefing: Briefing; meta: BriefingMeta }) {
  const Icon = OUTCOME_ICON[b.outcome];
  const demo = b.dataMode === "demo";
  return (
    <div className="flex flex-col gap-4">
      {demo && (
        <div className="flex items-start gap-3 rounded-xl border border-demo/30 bg-demo-soft px-4 py-3 text-[13px] text-demo">
          <FlaskConical className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Sample briefing.</strong> Results marked SAMPLE are illustrative and are not aviation data for this location. Live flight checks are not yet operational.
          </p>
        </div>
      )}

      <div className={cn("rounded-2xl border p-5", OUTCOME_STYLE[b.outcome])}>
        <div className="flex items-start gap-3">
          <Icon className="mt-0.5 size-6 shrink-0" />
          <div className="min-w-0">
            <p className="text-[17px] font-semibold">{demo ? `Sample result: ${OUTCOME_COPY[b.outcome]}` : OUTCOME_COPY[b.outcome]}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-ink-2">{b.headline}</p>
          </div>
        </div>
        {b.warnings.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-t border-current/15 pt-3 text-[13px] text-ink-2">
            {b.warnings.map((w) => (
              <li key={w} className="flex gap-2">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-caution" /> {w}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          {b.sections.map((s) => {
            const st = ITEM[s.status];
            return (
              <Card key={s.key}>
                <CardHeader>
                  <CardTitle>{s.title}</CardTitle>
                  <Badge tone={st.tone}>{st.label}</Badge>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {s.items.map((i, idx) => {
                      const it = ITEM[i.status];
                      return (
                        <li key={`${i.title}-${idx}`} className="flex gap-3">
                          <it.icon className={cn("mt-0.5 size-4 shrink-0", it.color)} aria-label={it.label} />
                          <div className="min-w-0 text-[13px]">
                            <p className="font-medium text-ink">{i.title}</p>
                            <p className="mt-0.5 leading-relaxed text-muted">{i.detail}</p>
                            {i.link && (
                              <a href={i.link.href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 text-[12.5px] text-[#8fb3ff] hover:text-cyan">
                                {i.link.label} <ExternalLink className="size-3" />
                              </a>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Check details</CardTitle>
              <DataBadge mode={demo ? "demo" : "live"} label={demo ? "Sample" : "Recorded"} />
            </CardHeader>
            <CardContent className="space-y-3">
              <FlightMap lat={meta.lat} lon={meta.lon} radiusM={meta.heightM ? Math.max(meta.heightM, 50) : undefined} airspace className="h-64" />
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-[12.5px]">
                <dt className="text-subtle">Location</dt>
                <dd className="text-ink-2">
                  {meta.label}
                  {meta.label !== formatCoords(meta.lat, meta.lon) && <span className="block tabular-nums text-subtle">{formatCoords(meta.lat, meta.lon)}</span>}
                </dd>
                <dt className="text-subtle">Planned</dt>
                <dd className="text-ink-2">{formatUkTime(meta.plannedStart, { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK</dd>
                <dt className="text-subtle">Max height</dt>
                <dd className="text-ink-2">{meta.heightM != null ? `${meta.heightM} m` : "–"}</dd>
                <dt className="text-subtle">Aircraft</dt>
                <dd className="text-ink-2">{b.aircraft?.name ?? "None selected"}</dd>
                {meta.recordedAt && (
                  <>
                    <dt className="text-subtle">Checked</dt>
                    <dd className="text-ink-2">{formatUkTime(meta.recordedAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK</dd>
                  </>
                )}
                {meta.id && (
                  <>
                    <dt className="text-subtle">Reference</dt>
                    <dd className="font-mono text-[11.5px] text-subtle">{meta.id.slice(0, 8)}</dd>
                  </>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Data sources</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-[12.5px]">
                {b.sources.map((s, idx) => (
                  <li key={`${s.name}-${idx}`}>
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-ink-2">{s.name}</span>
                      <Badge tone={s.mode === "live" ? "ok" : s.mode === "demo" ? "demo" : "neutral"}>
                        {s.mode === "live" ? "Live" : s.mode === "demo" ? "Sample" : s.mode === "calculated" ? "Calculated" : "Not connected"}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-subtle">
                      {s.licence !== "–" && <>{s.licence} · </>}
                      {s.retrievedAt ? `Retrieved ${formatUkTime(s.retrievedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "No data retrieved"}
                    </p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Before you fly</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-[12.5px]">
              {Object.values(REFERENCE_LINKS).map((l) => (
                <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface-2/50 px-3 py-2 text-ink-2 hover:border-line-strong hover:text-ink">
                  {l.label} <ExternalLink className="size-3.5 shrink-0 text-subtle" />
                </a>
              ))}
              <p className="pt-1 leading-relaxed text-subtle">
                You are responsible for every flight. A map or briefing showing no restriction does not mean you are authorised to fly.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
