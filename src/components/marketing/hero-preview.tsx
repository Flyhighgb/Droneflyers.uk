import {
  AlertTriangle,
  BookOpen,
  CalendarRange,
  CloudSun,
  LayoutDashboard,
  MapPinned,
  Plane,
  Search,
  ShieldCheck,
  Wind,
} from "lucide-react";
import { MapIllustration } from "./map-illustration";

/**
 * Hero product visual. Built from real UI primitives rather than a screenshot so
 * it stays crisp at every size. All values are illustrative and labelled so.
 */
export function HeroPreview() {
  return (
    <div className="relative">
      <div className="absolute -inset-x-10 -top-10 bottom-0 -z-10 bg-[radial-gradient(50%_60%_at_50%_30%,rgb(61_124_255/0.25),transparent_70%)] blur-2xl" aria-hidden />
      <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface/90 shadow-[0_0_0_1px_rgb(255_255_255/0.02),0_40px_120px_-30px_rgb(0_0_0/0.9),0_20px_60px_-30px_rgb(61_124_255/0.35)] backdrop-blur">
        {/* window chrome */}
        <div className="flex h-10 items-center gap-3 border-b border-line bg-surface-2/80 px-4">
          <div className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-white/10" />
            <span className="size-2.5 rounded-full bg-white/10" />
            <span className="size-2.5 rounded-full bg-white/10" />
          </div>
          <div className="mx-auto flex h-6 w-full max-w-xs items-center gap-2 rounded-md border border-line bg-canvas/60 px-2.5 text-[11px] text-subtle">
            <Search className="size-3" /> Search postcode, mission or drone
          </div>
          <span className="rounded-full border border-demo/30 bg-demo-soft px-2 py-0.5 text-[10.5px] font-medium text-demo">Illustrative</span>
        </div>

        <div className="grid grid-cols-12">
          {/* mini sidebar */}
          <div className="col-span-1 hidden flex-col items-center gap-1.5 border-r border-line bg-surface-2/40 py-4 md:flex" aria-hidden>
            {[LayoutDashboard, MapPinned, CloudSun, CalendarRange, BookOpen, Plane].map((Icon, i) => (
              <span key={i} className={`flex size-8 items-center justify-center rounded-lg ${i === 1 ? "bg-brand-soft text-[#8fb3ff]" : "text-subtle"}`}>
                <Icon className="size-4" />
              </span>
            ))}
          </div>

          {/* map */}
          <div className="relative col-span-12 aspect-[16/11] border-line md:col-span-7 md:aspect-auto md:border-r">
            <MapIllustration />
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded-lg border border-line-strong bg-surface/85 px-2.5 py-1.5 text-[11px] text-ink-2 backdrop-blur">
              <MapPinned className="size-3.5 text-cyan" /> Field site · 14:30 · 60 m AGL
            </div>
          </div>

          {/* briefing panel */}
          <div className="col-span-12 space-y-3 p-4 md:col-span-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-subtle">Flight check</p>
              <span className="text-[10.5px] text-subtle">Sample briefing</span>
            </div>
            <div className="rounded-xl border border-caution/30 bg-caution-soft p-3">
              <div className="flex items-center gap-2 text-[13px] font-medium text-caution">
                <AlertTriangle className="size-4" /> Caution
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-ink-2">Further checks or permission may be required before flying here.</p>
            </div>

            <ul className="space-y-1.5 text-[11.5px]">
              {[
                { label: "Aerodrome FRZ", value: "Nearby", tone: "text-caution" },
                { label: "Controlled airspace", value: "Boundary nearby", tone: "text-[#8fb3ff]" },
                { label: "Temporary restrictions", value: "None in sample", tone: "text-ok" },
                { label: "NOTAMs", value: "1 to review", tone: "text-caution" },
              ].map((r) => (
                <li key={r.label} className="flex items-center justify-between rounded-lg border border-line bg-surface-2/60 px-2.5 py-2">
                  <span className="text-muted">{r.label}</span>
                  <span className={`font-medium ${r.tone}`}>{r.value}</span>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { icon: Wind, k: "Wind", v: "14", u: "km/h" },
                { icon: Wind, k: "Gusts", v: "26", u: "km/h" },
                { icon: CloudSun, k: "Cloud", v: "40", u: "%" },
              ].map((w) => (
                <div key={w.k} className="rounded-lg border border-line bg-surface-2/60 p-2">
                  <p className="text-[10px] text-subtle">{w.k}</p>
                  <p className="mt-0.5 text-sm font-semibold tabular-nums text-ink">
                    {w.v}
                    <span className="ml-0.5 text-[10px] font-normal text-muted">{w.u}</span>
                  </p>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[10.5px] text-subtle">
              <ShieldCheck className="size-3.5 text-muted" /> Sources and retrieval time shown on every live check
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
