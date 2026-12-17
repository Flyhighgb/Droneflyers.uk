"use client";

import { ChevronDown, ChevronUp, Info, Loader2 } from "lucide-react";
import { ZONE_COLOURS, ZONE_LEVEL_COPY, type ZoneLevel } from "@/lib/aviation/zones";

export type AirspaceState =
  | { kind: "loading" }
  | { kind: "zoom" }
  | { kind: "unavailable"; reason: string }
  | { kind: "ok"; mode: "live" | "demo"; count: number; source: { name: string; licence: string; updatedAt: string | null }; loading?: boolean };

const LEVELS: ZoneLevel[] = ["restriction", "caution", "info"];

/** Key and data status for the drone-zone overlay. Sits over the map, bottom-left. */
export function AirspaceLegend({ state, open, onOpenChange }: { state: AirspaceState; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <div className="pointer-events-auto absolute bottom-2 left-2 z-10 max-w-[min(300px,calc(100%-1rem))] rounded-lg border border-black/10 bg-white/95 text-[11.5px] leading-snug text-[#0b1220] shadow-md backdrop-blur">
      <button type="button" onClick={() => onOpenChange(!open)} className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 font-semibold" aria-expanded={open}>
        <span className="flex items-center gap-1.5">
          Drone zones
          {state.kind === "ok" && state.mode === "demo" && <span className="rounded-full bg-purple-100 px-1.5 text-[10.5px] font-medium text-purple-700">Sample</span>}
          {(state.kind === "loading" || (state.kind === "ok" && state.loading)) && <Loader2 className="size-3 animate-spin text-[#536077]" aria-label="Loading" />}
          {!open && state.kind === "zoom" && <span className="font-normal text-[#b45309]">Zoom in</span>}
          {!open && state.kind === "unavailable" && <span className="font-normal text-[#b45309]">Not shown</span>}
          {!open && (
            <span className="ml-0.5 flex gap-1" aria-hidden>
              {LEVELS.map((l) => (
                <span key={l} className="size-2.5 rounded-sm border-2" style={{ borderColor: ZONE_COLOURS[l], background: `${ZONE_COLOURS[l]}38` }} />
              ))}
            </span>
          )}
        </span>
        {open ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
      </button>
      {open && (
        <div className="space-y-1.5 border-t border-black/10 px-2.5 py-2">
          <ul className="space-y-1">
            {LEVELS.map((l) => (
              <li key={l} className="flex items-start gap-2" title={ZONE_LEVEL_COPY[l].detail}>
                <span className="mt-0.5 size-3 shrink-0 rounded-sm border-2" style={{ borderColor: ZONE_COLOURS[l], background: `${ZONE_COLOURS[l]}38` }} />
                <span>
                  <span className="font-medium">{ZONE_LEVEL_COPY[l].label}</span>
                  {l === "restriction" && <span className="text-[#536077]"> · permission needed or no flying</span>}
                  {l === "caution" && <span className="text-[#536077]"> · permission may be needed</span>}
                </span>
              </li>
            ))}
          </ul>
          <StatusLine state={state} />
          <p className="flex gap-1 text-[10.5px] text-[#536077]">
            <Info className="mt-px size-3 shrink-0" />
            No zone shown doesn&apos;t mean you can fly. Check NOTAMs, landowner permission and the rules for your drone. Tap a zone for details.
          </p>
        </div>
      )}
    </div>
  );
}

function StatusLine({ state }: { state: AirspaceState }) {
  if (state.kind === "loading") return <p className="text-[#536077]">Loading zones…</p>;
  if (state.kind === "zoom") return <p className="font-medium text-[#b45309]">Zoom in to see drone zones.</p>;
  if (state.kind === "unavailable") return <p className="font-medium text-[#b45309]">Zones not shown: {state.reason}</p>;
  if (state.mode === "demo")
    return <p className="text-purple-700">Sample zones in the Peak District for the demo. They are not real airspace.</p>;
  return (
    <p className="text-[#536077]">
      {state.count === 0 ? "No zones in the loaded data for this area. " : `${state.count} zone${state.count === 1 ? "" : "s"} in view. `}
      Source: {state.source.name}
      {state.source.licence ? ` (${state.source.licence})` : ""}.
    </p>
  );
}
