import "server-only";
import { buildBriefing, type Briefing } from "@/lib/briefing";
import { getAviationProvider } from "@/lib/providers/aviation";
import { getForecast } from "@/lib/providers/weather";
import { listDroneOptions } from "@/lib/data/drones";
import { hasFeature } from "@/lib/plans";
import { sunTimes } from "@/lib/sun";
import { middayUtc, utcToZoned } from "@/lib/time";
import type { Workspace } from "@/lib/workspace";
import type { FlightCheck } from "@/lib/supabase/types";

export type CheckRequest = { lat: number; lon: number; label: string; plannedStart: Date; heightM: number; droneId: string | null; durationMin?: number | null };

export async function runFlightCheck(ws: Workspace, req: CheckRequest): Promise<Briefing> {
  const demo = ws.mode === "demo";
  const provider = getAviationProvider({ demo });
  const drones = await listDroneOptions(ws);
  const aircraft = drones.find((d) => d.id === req.droneId) ?? null;
  const [airspace, temporary, wx] = await Promise.all([
    provider.airspace(req.lat, req.lon, req.heightM, req.plannedStart, req.durationMin ?? 60),
    provider.temporary(req.lat, req.lon, req.heightM, req.plannedStart, req.durationMin ?? 60),
    getForecast(req.lat, req.lon, { demo, days: 14 }),
  ]);
  return buildBriefing({
    lat: req.lat,
    lon: req.lon,
    label: req.label,
    plannedStart: req.plannedStart,
    heightM: req.heightM,
    now: new Date(),
    aircraft,
    profile: { flyerId: ws.profile?.flyer_id ?? null, operatorId: ws.profile?.operator_id ?? null },
    airspace,
    temporary,
    aviationMode: provider.mode,
    weather: wx.ok ? { status: "ok", forecast: wx.forecast } : { status: "unavailable", reason: wx.message },
    weatherIntelligence: hasFeature(ws.tier, "weather_intelligence"),
    sun: sunTimes(middayUtc(utcToZoned(req.plannedStart).date), req.lat, req.lon),
  });
}

/** Rebuild a briefing from a stored flight_checks row. */
export function briefingFromRecord(r: FlightCheck): Briefing | null {
  const f = r.findings as { version?: number; headline?: string; sections?: Briefing["sections"]; aircraft?: Briefing["aircraft"] } | null;
  if (!f || f.version !== 1 || !Array.isArray(f.sections)) return null;
  return {
    version: 1,
    outcome: r.outcome,
    dataMode: r.data_mode,
    headline: f.headline ?? "",
    sections: f.sections,
    aircraft: f.aircraft ?? null,
    warnings: Array.isArray(r.warnings) ? (r.warnings as string[]) : [],
    sources: Array.isArray(r.sources) ? (r.sources as Briefing["sources"]) : [],
    weather: (r.weather as Briefing["weather"]) ?? null,
  };
}
