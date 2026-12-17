import "server-only";
import { createClient } from "@/lib/supabase/server";
import { parseIntervalMs } from "@/lib/time";
import { checkFreshness, evaluateAirspace, evaluateNotams, type AirspaceRecord, type NotamRecord } from "@/lib/aviation/evaluate";
import { intersectsBbox, sampleZoneRecords, zonesFromRecords, type Bbox, type ZoneCollection } from "@/lib/aviation/zones";

/**
 * UK aviation data providers (airspace, Flight Restriction Zones, NOTAMs and
 * temporary restrictions). The live provider reads licensed data imported
 * into the database; while none is loaded, or it is out of date, it reports
 * "unavailable" — never "clear". The demo provider returns obviously
 * fictional findings for the demo workspace.
 */
export type AviationFinding = { status: "clear" | "caution" | "restriction" | "info"; title: string; detail: string };
export type AviationLookup =
  | { status: "ok"; findings: AviationFinding[]; source: { name: string; url: string; licence: string; retrievedAt: string; validTo?: string | null } }
  | { status: "unavailable"; reason: string };

export interface AviationProvider {
  id: string;
  mode: "live" | "demo";
  airspace(lat: number, lon: number, heightM: number, at: Date, durationMin?: number): Promise<AviationLookup>;
  temporary(lat: number, lon: number, heightM: number, at: Date, durationMin?: number): Promise<AviationLookup>;
}

const notConnected: AviationProvider = {
  id: "none",
  mode: "live",
  async airspace() {
    return { status: "unavailable", reason: "No licensed UK airspace data source is connected yet, so FlightDesk cannot check airspace or Flight Restriction Zones for this location." };
  },
  async temporary() {
    return { status: "unavailable", reason: "No NOTAM or temporary restriction feed is connected yet, so FlightDesk cannot check temporary restrictions for this time." };
  },
};

const DEMO_SOURCE = { name: "FlightDesk sample data", url: "/app/flight-checker", licence: "Illustrative only — not aviation data" };

const demo: AviationProvider = {
  id: "demo",
  mode: "demo",
  async airspace() {
    return {
      status: "ok",
      source: { ...DEMO_SOURCE, retrievedAt: new Date().toISOString() },
      findings: [
        { status: "caution", title: "SAMPLE: Example controlled airspace nearby", detail: "Illustrative finding to show how airspace results appear. It is not about this location." },
        { status: "info", title: "SAMPLE: No example Flight Restriction Zone", detail: "Illustrative only. A real check would list any Flight Restriction Zone that overlaps the flight area." },
      ],
    };
  },
  async temporary() {
    return {
      status: "ok",
      source: { ...DEMO_SOURCE, retrievedAt: new Date().toISOString() },
      findings: [{ status: "caution", title: "SAMPLE: Example temporary restriction", detail: "Illustrative NOTAM-style entry showing how temporary restrictions will be listed with their times." }],
    };
  },
};

/**
 * Licensed data loaded into airspace_data / notams by scripts/import-aviation.ts.
 * Used only while integration_status says the load is configured and fresh;
 * otherwise the lookup is reported as unavailable.
 */
const NEARBY_DEG = 0.05; // ~5 km prefilter around the point; exact distances are computed in evaluate.ts

async function status(key: string) {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("integration_status").select("configured, last_success_at, stale_after").eq("key", key).maybeSingle();
  if (!data) return null;
  return { configured: data.configured, last_success_at: data.last_success_at, stale_after_ms: intervalMs(data.stale_after) };
}

const database: AviationProvider = {
  id: "database",
  mode: "live",
  async airspace(lat, lon, heightM, at, durationMin = 60) {
    const fresh = checkFreshness(await status("uk-airspace"), new Date(), "airspace");
    if (!fresh.ok) return { status: "unavailable", reason: fresh.reason };
    const supabase = (await createClient())!;
    const { data, error } = await supabase
      .from("airspace_data")
      .select("id, source, category, name, lower_limit_m, upper_limit_m, geometry, valid_from, valid_to, effective_cycle, licence, retrieved_at")
      .lte("min_lat", lat + NEARBY_DEG)
      .gte("max_lat", lat - NEARBY_DEG)
      .lte("min_lon", lon + NEARBY_DEG * 2)
      .gte("max_lon", lon - NEARBY_DEG * 2)
      .limit(500);
    if (error) return { status: "unavailable", reason: "The airspace data couldn't be read. Try again shortly." };
    const rows = data ?? [];
    const findings = evaluateAirspace(rows as unknown as AirspaceRecord[], { lat, lon, heightM, start: at, end: new Date(at.getTime() + durationMin * 60_000) });
    const src = await sourceInfo("uk-airspace", rows[0]);
    return { status: "ok", findings, source: src };
  },
  async temporary(lat, lon, heightM, at, durationMin = 60) {
    const fresh = checkFreshness(await status("uk-notam"), new Date(), "NOTAM");
    if (!fresh.ok) return { status: "unavailable", reason: fresh.reason };
    const supabase = (await createClient())!;
    const end = new Date(at.getTime() + durationMin * 60_000);
    const { data, error } = await supabase
      .from("notams")
      .select("id, source, notam_id, q_code, latitude, longitude, radius_nm, lower_limit_ft, upper_limit_ft, valid_from, valid_to, raw_text, retrieved_at")
      .or(`valid_to.is.null,valid_to.gte.${at.toISOString()}`)
      .gte("latitude", lat - 1)
      .lte("latitude", lat + 1)
      .limit(1000);
    if (error) return { status: "unavailable", reason: "The NOTAM data couldn't be read. Try again shortly." };
    const findings = evaluateNotams((data ?? []) as NotamRecord[], { lat, lon, heightM, start: at, end });
    const src = await sourceInfo("uk-notam", data?.[0]);
    return { status: "ok", findings, source: src };
  },
};

async function sourceInfo(key: string, row?: { source?: string; licence?: string | null; retrieved_at?: string; effective_cycle?: string | null } | null) {
  const supabase = (await createClient())!;
  const { data } = await supabase.from("integration_status").select("last_success_at").eq("key", key).maybeSingle();
  const kind = key === "uk-airspace" ? "Airspace" : "NOTAMs";
  return {
    name: row?.source ? `${kind}: ${row.source}${row.effective_cycle ? `, cycle ${row.effective_cycle}` : ""}` : `${kind}: no records near this location`,
    url: "",
    licence: row?.licence ?? "See data agreement",
    retrievedAt: data?.last_success_at ?? row?.retrieved_at ?? new Date().toISOString(),
  };
}

/** Postgres interval text ("28 days", "03:00:00", "1 day 02:00:00") to milliseconds. */
export function intervalMs(v: string | null | undefined): number {
  return parseIntervalMs(v) || 24 * 3_600_000;
}

export function getAviationProvider(opts: { demo: boolean }): AviationProvider {
  if (opts.demo) return demo;
  return process.env.AVIATION_DATA === "off" ? notConnected : database;
}

export type AviationStatus = { airspace: { live: boolean; reason?: string; updatedAt: string | null }; notam: { live: boolean; reason?: string; updatedAt: string | null } };

/** Whether each aviation data type is currently live (configured and fresh), for page labels. */
export async function aviationStatus(opts: { demo: boolean }): Promise<AviationStatus | null> {
  if (opts.demo) return null;
  if (process.env.AVIATION_DATA === "off") return { airspace: { live: false, updatedAt: null }, notam: { live: false, updatedAt: null } };
  const [a, n] = await Promise.all([status("uk-airspace"), status("uk-notam")]);
  const now = new Date();
  const fa = checkFreshness(a, now, "airspace");
  const fn = checkFreshness(n, now, "NOTAM");
  return {
    airspace: { live: fa.ok, reason: fa.ok ? undefined : fa.reason, updatedAt: a?.last_success_at ?? null },
    notam: { live: fn.ok, reason: fn.ok ? undefined : fn.reason, updatedAt: n?.last_success_at ?? null },
  };
}

export type ZonesResult =
  | { status: "ok"; mode: "live" | "demo"; zones: ZoneCollection; source: { name: string; licence: string; updatedAt: string | null } }
  | { status: "unavailable"; reason: string };

/**
 * Airspace zones inside a map area, for the drone-zone overlay. Uses the same
 * freshness rule as the flight checker: stale or missing data is reported as
 * unavailable, never drawn as if it were current.
 */
export async function airspaceZones(opts: { demo: boolean }, bbox: Bbox): Promise<ZonesResult> {
  const now = new Date();
  if (opts.demo) {
    const records = sampleZoneRecords().filter((r) => intersectsBbox(r.geometry, bbox));
    return { status: "ok", mode: "demo", zones: zonesFromRecords(records, now, { sample: true }), source: { name: "FlightDesk sample data", licence: "Illustrative only — not aviation data", updatedAt: null } };
  }
  if (process.env.AVIATION_DATA === "off") return { status: "unavailable", reason: "Airspace data is switched off on this server." };
  const st = await status("uk-airspace");
  const fresh = checkFreshness(st, now, "airspace");
  if (!fresh.ok) return { status: "unavailable", reason: fresh.reason };
  const supabase = (await createClient())!;
  const { data, error } = await supabase
    .from("airspace_data")
    .select("id, source, category, name, lower_limit_m, upper_limit_m, geometry, valid_from, valid_to, effective_cycle, licence")
    .lte("min_lat", bbox.north)
    .gte("max_lat", bbox.south)
    .lte("min_lon", bbox.east)
    .gte("max_lon", bbox.west)
    .limit(2000);
  if (error) return { status: "unavailable", reason: "The airspace data couldn't be read. Try again shortly." };
  const rows = (data ?? []) as unknown as (AirspaceRecord & { licence: string | null })[];
  const sources = [...new Set(rows.map((r) => r.source))];
  const cycles = [...new Set(rows.map((r) => r.effective_cycle).filter(Boolean))];
  const licences = [...new Set(rows.map((r) => r.licence).filter(Boolean))];
  return {
    status: "ok",
    mode: "live",
    zones: zonesFromRecords(rows, now),
    source: {
      name: sources.length ? `${sources.join(", ")}${cycles.length ? `, cycle ${cycles.join("/")}` : ""}` : "No zones in the loaded data for this area",
      licence: licences.join("; "),
      updatedAt: st?.last_success_at ?? null,
    },
  };
}
