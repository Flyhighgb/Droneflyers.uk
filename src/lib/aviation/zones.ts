/**
 * Turns stored airspace records into map zones (GeoJSON) for the drone-zone
 * overlay. Pure and unit-tested. The colours follow the same rules as the
 * flight checker (evaluate.ts): restrictive categories are red, other
 * controlled airspace amber. The map never shows "green" areas: the absence
 * of a zone only means none is in the loaded data.
 * Relative imports only, like the rest of src/lib/aviation.
 */
import { RESTRICTIVE, categoryLabel, type AirspaceRecord } from "./evaluate";
import type { Geometry, Position } from "./geo";

export type ZoneLevel = "restriction" | "caution" | "info";

export const ZONE_LEVEL_COPY: Record<ZoneLevel, { label: string; detail: string }> = {
  restriction: { label: "Restricted", detail: "Flight Restriction Zones, prohibited, restricted and danger areas. You need permission to fly here, or may not fly at all." },
  caution: { label: "Controlled airspace", detail: "Control zones and aerodrome traffic zones. Permission from the airport or air traffic unit may be needed." },
  info: { label: "Other airspace", detail: "Other published airspace. Check its details before you fly." },
};

/** Map colours (hex, because MapLibre paint can't read CSS variables). Match --color-danger / --color-caution. */
export const ZONE_COLOURS: Record<ZoneLevel, string> = { restriction: "#ef4444", caution: "#f59e0b", info: "#64748b" };

const CAUTION_CATEGORIES = new Set(["CTR", "ATZ", "TRA"]);

export function zoneLevel(category: string): ZoneLevel {
  if (RESTRICTIVE.has(category)) return "restriction";
  if (CAUTION_CATEGORIES.has(category)) return "caution";
  return "info";
}

export type ZoneProperties = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  level: ZoneLevel;
  /** Draw order: higher on top. */
  rank: number;
  limits: string;
  source: string;
  cycle: string | null;
  validTo: string | null;
  sample: boolean;
};

export type ZoneFeature = {
  type: "Feature";
  id?: number;
  properties: ZoneProperties;
  geometry: { type: "Polygon"; coordinates: Position[][] } | { type: "MultiPolygon"; coordinates: Position[][][] };
};
export type ZoneCollection = { type: "FeatureCollection"; features: ZoneFeature[] };

export type Bbox = { west: number; south: number; east: number; north: number };

/** Largest area the map asks for at once (degrees), roughly a county or two. */
export const MAX_BBOX_SPAN = { lat: 3, lon: 5 };

export function parseBbox(v: string | null): Bbox | null {
  if (!v) return null;
  const n = v.split(",").map(Number);
  if (n.length !== 4 || n.some((x) => !Number.isFinite(x))) return null;
  const [west, south, east, north] = n;
  if (south < -90 || north > 90 || west < -180 || east > 180 || south >= north || west >= east) return null;
  return { west, south, east, north };
}

export function bboxTooLarge(b: Bbox) {
  return b.north - b.south > MAX_BBOX_SPAN.lat || b.east - b.west > MAX_BBOX_SPAN.lon;
}

function fmtLimit(m: number | null, surface: string) {
  if (m == null) return surface;
  return `${Math.round(m).toLocaleString("en-GB")} m (${Math.round(m / 0.3048).toLocaleString("en-GB")} ft)`;
}

export function formatLimits(lower: number | null, upper: number | null) {
  return `${fmtLimit(lower && lower > 0 ? lower : null, "Surface")} to ${fmtLimit(upper, "unlimited")}`;
}

/** Circle as a 64-point polygon (good to a few metres at FRZ sizes). */
export function circlePolygon(lon: number, lat: number, radiusM: number, steps = 64): Position[][] {
  const pts: Position[] = [];
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    pts.push([round(lon + dLon * Math.cos(a)), round(lat + dLat * Math.sin(a))]);
  }
  pts[steps] = pts[0];
  return [pts];
}

const round = (x: number) => Math.round(x * 1e6) / 1e6;

function toMapGeometry(g: Geometry): ZoneFeature["geometry"] | null {
  if (g.type === "Point") return g.radius_m > 0 ? { type: "Polygon", coordinates: circlePolygon(g.coordinates[0], g.coordinates[1], g.radius_m) } : null;
  if (g.type === "Polygon" || g.type === "MultiPolygon") return g as ZoneFeature["geometry"];
  return null;
}

function activeOn(validFrom: string | null, validTo: string | null, at: Date) {
  const t = at.getTime();
  return (!validFrom || Date.parse(validFrom) <= t) && (!validTo || Date.parse(validTo) >= t);
}

const RANK: Record<ZoneLevel, number> = { info: 1, caution: 2, restriction: 3 };

/** Records currently in force, as map features. Out-of-date or malformed records are left out. */
export function zonesFromRecords(records: AirspaceRecord[], at: Date, opts: { sample?: boolean } = {}): ZoneCollection {
  const features: ZoneFeature[] = [];
  for (const r of records) {
    if (!activeOn(r.valid_from, r.valid_to, at)) continue;
    const geometry = r.geometry ? toMapGeometry(r.geometry) : null;
    if (!geometry) continue;
    const level = zoneLevel(r.category);
    features.push({
      type: "Feature",
      id: features.length,
      properties: {
        id: r.id,
        name: r.name,
        category: r.category,
        categoryLabel: categoryLabel(r.category),
        level,
        rank: RANK[level],
        limits: formatLimits(r.lower_limit_m, r.upper_limit_m),
        source: r.source,
        cycle: r.effective_cycle,
        validTo: r.valid_to,
        sample: !!opts.sample,
      },
      geometry,
    });
  }
  // Draw lower levels first so red zones sit on top.
  features.sort((a, b) => a.properties.rank - b.properties.rank);
  features.forEach((f, i) => (f.id = i));
  return { type: "FeatureCollection", features };
}

export function intersectsBbox(g: Geometry, b: Bbox) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (p: Position) => {
    w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]);
  };
  if (g.type === "Point") {
    const dLat = g.radius_m / 111_320;
    const dLon = g.radius_m / (111_320 * Math.cos((g.coordinates[1] * Math.PI) / 180));
    visit([g.coordinates[0] - dLon, g.coordinates[1] - dLat]);
    visit([g.coordinates[0] + dLon, g.coordinates[1] + dLat]);
  } else if (g.type === "Polygon") g.coordinates.forEach((r) => r.forEach(visit));
  else g.coordinates.forEach((p) => p.forEach((r) => r.forEach(visit)));
  return w <= b.east && e >= b.west && s <= b.north && n >= b.south;
}

/**
 * Demo workspace only: made-up zones in the Peak District so the overlay can
 * be seen without real data. Every name starts "SAMPLE" and none matches a
 * real airfield or restriction.
 */
export const SAMPLE_CENTRE = { lat: 53.33, lon: -1.78 };

export function sampleZoneRecords(): AirspaceRecord[] {
  const { lat, lon } = SAMPLE_CENTRE;
  const base = { source: "FlightDesk sample data", valid_from: null, valid_to: null, effective_cycle: null };
  const box = (w: number, s: number, e: number, n: number): Geometry => ({ type: "Polygon", coordinates: [[[w, s], [e, s], [e, n], [w, n], [w, s]]] });
  return [
    { ...base, id: "sample-ctr", category: "CTR", name: "SAMPLE Example control zone", lower_limit_m: null, upper_limit_m: 762, geometry: box(lon - 0.2, lat - 0.11, lon + 0.08, lat + 0.07) },
    { ...base, id: "sample-frz", category: "FRZ", name: "SAMPLE Example airfield FRZ", lower_limit_m: null, upper_limit_m: 610, geometry: { type: "Point", coordinates: [lon - 0.07, lat - 0.02], radius_m: 4_500 } },
    { ...base, id: "sample-atz", category: "ATZ", name: "SAMPLE Example aerodrome traffic zone", lower_limit_m: null, upper_limit_m: 610, geometry: { type: "Point", coordinates: [lon + 0.17, lat + 0.06], radius_m: 3_700 } },
    { ...base, id: "sample-danger", category: "DANGER", name: "SAMPLE Example danger area", lower_limit_m: null, upper_limit_m: 1_524, geometry: box(lon + 0.12, lat - 0.15, lon + 0.27, lat - 0.06) },
    { ...base, id: "sample-prohibited", category: "PROHIBITED", name: "SAMPLE Example prohibited area", lower_limit_m: null, upper_limit_m: 701, geometry: { type: "Point", coordinates: [lon - 0.27, lat + 0.11], radius_m: 1_800 } },
  ];
}
