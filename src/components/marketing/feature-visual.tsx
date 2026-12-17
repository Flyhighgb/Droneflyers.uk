import {
  AlertTriangle,
  BatteryMedium,
  CheckCircle2,
  CircleSlash,
  ClipboardCheck,
  FileText,
  Plane,
  Wrench,
} from "lucide-react";
import { cn } from "@/lib/utils";

function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-2xl border border-line-strong bg-surface p-5 shadow-card sm:p-6", className)}>
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-60 mask-radial" aria-hidden />
      <div className="relative">{children}</div>
      <p className="relative mt-4 text-right text-[10.5px] text-subtle">Illustrative · sample data</p>
    </div>
  );
}

export function FeatureVisual({ slug }: { slug: string }) {
  switch (slug) {
    case "flight-checker":
      return (
        <Frame>
          <div className="space-y-2.5">
            {[
              { icon: CheckCircle2, tone: "ok", title: "No identified restriction in the available data", body: "Landowner permission and operational requirements still apply." },
              { icon: AlertTriangle, tone: "caution", title: "Caution", body: "Further checks or permission may be required." },
              { icon: CircleSlash, tone: "danger", title: "Restriction identified", body: "Authorisation or alternative arrangements required." },
            ].map((s) => (
              <div
                key={s.title}
                className={cn(
                  "flex gap-3 rounded-xl border p-3.5",
                  s.tone === "ok" && "border-ok/25 bg-ok-soft",
                  s.tone === "caution" && "border-caution/25 bg-caution-soft",
                  s.tone === "danger" && "border-danger/25 bg-danger-soft",
                )}
              >
                <s.icon className={cn("mt-0.5 size-4 shrink-0", s.tone === "ok" ? "text-ok" : s.tone === "caution" ? "text-caution" : "text-danger")} />
                <div>
                  <p className="text-[13px] font-medium text-ink">{s.title}</p>
                  <p className="mt-0.5 text-[12px] text-ink-2/80">{s.body}</p>
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between rounded-xl border border-line bg-surface-2/70 px-3.5 py-2.5 text-[11.5px] text-muted">
              <span>Sources · retrieval time · AIRAC cycle</span>
              <span className="font-mono text-subtle">recorded</span>
            </div>
          </div>
        </Frame>
      );
    case "weather":
      return (
        <Frame>
          <div className="grid grid-cols-4 gap-2">
            {[
              ["Wind", "14", "km/h"],
              ["Gusts", "26", "km/h"],
              ["Rain", "10", "%"],
              ["Visibility", "18", "km"],
            ].map(([k, v, u]) => (
              <div key={k} className="rounded-xl border border-line bg-surface-2/70 p-3">
                <p className="text-[11px] text-subtle">{k}</p>
                <p className="mt-1 text-lg font-semibold tabular-nums">
                  {v}
                  <span className="ml-0.5 text-[11px] font-normal text-muted">{u}</span>
                </p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex h-32 items-end gap-1.5">
            {[6, 8, 11, 14, 18, 22, 25, 23, 19, 15, 11, 9].map((v, i) => (
              <div key={i} className={cn("flex-1 rounded-t-[4px]", v > 20 ? "bg-caution/70" : "bg-brand")} style={{ height: `${(v / 28) * 100}%` }} />
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[10.5px] text-subtle">
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
          </div>
        </Frame>
      );
    case "mission-planner":
      return (
        <Frame>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[10.5px] text-subtle">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
            {Array.from({ length: 28 }, (_, i) => {
              const mission = [3, 9, 10, 17, 23].includes(i);
              return (
                <span
                  key={i}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-lg border text-[11.5px]",
                    mission ? "border-brand/40 bg-brand-soft font-medium text-[#a9c3ff]" : "border-line text-muted",
                  )}
                >
                  {i + 1}
                </span>
              );
            })}
          </div>
          <div className="mt-4 rounded-xl border border-line bg-surface-2/70 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium">Roof inspection</p>
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] text-[#a9c3ff]">Planned</span>
            </div>
            <div className="mt-2.5 flex gap-1.5">
              {["Flight check", "Weather", "Checklist 8/12"].map((c) => (
                <span key={c} className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] text-muted">
                  <ClipboardCheck className="size-3" /> {c}
                </span>
              ))}
            </div>
          </div>
        </Frame>
      );
    case "logbook":
      return (
        <Frame>
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-[12px]">
              <thead className="bg-surface-2/80 text-subtle">
                <tr>
                  <th className="px-3 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 font-medium">Aircraft</th>
                  <th className="px-3 py-2 font-medium">Purpose</th>
                  <th className="px-3 py-2 text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[
                  ["14 Dec", "Survey quad", "Photography", "22m"],
                  ["12 Dec", "Compact drone", "Practice", "14m"],
                  ["09 Dec", "Survey quad", "Inspection", "31m"],
                  ["02 Dec", "Compact drone", "Recreational", "18m"],
                ].map((r) => (
                  <tr key={r.join()} className="text-ink-2">
                    {r.map((c, i) => (
                      <td key={i} className={cn("px-3 py-2.5", i === 3 && "text-right tabular-nums")}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            {[
              ["Total", "18h 36m"],
              ["Flights", "64"],
              ["Average", "17m"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-surface-2/70 py-2.5">
                <p className="text-[11px] text-subtle">{k}</p>
                <p className="text-sm font-semibold tabular-nums">{v}</p>
              </div>
            ))}
          </div>
        </Frame>
      );
    case "drone-management":
      return (
        <Frame>
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/70 p-3.5">
            <span className="flex size-10 items-center justify-center rounded-lg bg-brand-soft text-[#8fb3ff]">
              <Plane className="size-5" />
            </span>
            <div className="flex-1">
              <p className="text-[13px] font-medium">Survey quad</p>
              <p className="text-[11.5px] text-muted">Class UK2 · 9h 12m total</p>
            </div>
            <span className="rounded-full bg-ok-soft px-2 py-0.5 text-[11px] text-ok">Active</span>
          </div>
          <div className="mt-3 space-y-2">
            {[
              ["Battery A", 42, 70],
              ["Battery B", 118, 45],
              ["Battery C", 201, 20],
            ].map(([n, cycles, health]) => (
              <div key={n as string} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/70 px-3.5 py-2.5 text-[12px]">
                <BatteryMedium className="size-4 text-muted" />
                <span className="w-20 text-ink-2">{n}</span>
                <span className="w-20 text-subtle tabular-nums">{cycles} cycles</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5">
                  <div className={cn("h-full rounded-full", (health as number) > 40 ? "bg-brand" : "bg-caution")} style={{ width: `${health}%` }} />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-caution/25 bg-caution-soft px-3.5 py-2.5 text-[12px] text-caution">
            <Wrench className="size-4" /> Propeller inspection due in 3 days
          </div>
        </Frame>
      );
    case "business-hub":
      return (
        <Frame>
          <div className="grid grid-cols-3 gap-2">
            {[
              { col: "Enquiry", jobs: ["Estate survey"] },
              { col: "Scheduled", jobs: ["Roof inspection", "Wedding aerials"] },
              { col: "Completed", jobs: ["Solar farm"] },
            ].map((c) => (
              <div key={c.col} className="rounded-xl border border-line bg-surface-2/50 p-2">
                <p className="px-1 pb-2 text-[11px] font-medium text-subtle">{c.col}</p>
                <div className="space-y-1.5">
                  {c.jobs.map((j) => (
                    <div key={j} className="rounded-lg border border-line bg-surface-3 px-2 py-2 text-[11.5px] text-ink-2">
                      {j}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface-2/70 p-3">
            <FileText className="size-4 text-[#8fb3ff]" />
            <div className="flex-1 text-[12px]">
              <p className="font-medium text-ink">Risk assessment</p>
              <p className="text-subtle">Editable template · export as PDF</p>
            </div>
            <span className="rounded-md border border-line px-2 py-1 text-[11px] text-muted">Draft</span>
          </div>
        </Frame>
      );
    default:
      return null;
  }
}
