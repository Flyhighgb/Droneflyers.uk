/**
 * Airspace records → GeoJSON for drawing on the map. Pure and unit-tested.
 * Colours follow how the flight checker treats each category: restrictive
 * categories (FRZ, prohibited, restricted, danger, RA(T)) in red, other
 * airspace (CTR, ATZ, TRA, other) in amber. An empty map is not a permission
 * to fly; the UI says so wherever zones are drawn.
 */
import { categoryLabel, RESTRICTIVE, type AirspaceRecord } from "./evaluate";

export type ZoneSeverity = "restriction" | "caution";
export type ZoneProperties = {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  severity: ZoneSeverity;
  limits: string;
  source: string;
  cycle: string | null;
  sample: boolean;
};
export type ZoneFeature = { type: "Feature"; id?: string; properties: ZoneProperties; geometry: { type: "Polygon"; coordinates: number[][][] } | { type: "MultiPolygon"; coordinates: number[][][][] } };
export type ZoneCollection = { type: "FeatureCollection"; features: ZoneFeature[] };

/** Largest map view (degrees of longitude) for which zones are fetched. */
export const MAX_SPAN_DEG = 16; // the whole UK at the default zoom
export const MAX_ZONES = 3000;

const FT = 0.3048;
function fmtLimit(m: number | null, ground: string) {
  if (m == null) return ground;
  return `${Math.round(m)} m (${Math.round(m / FT).toLocaleString("en-GB")} ft)`;
}
export function zoneLimits(lower: number | null, upper: number | null) {
  return `${fmtLimit(lower, "Surface")} to ${upper == null ? "no upper limit" : fmtLimit(upper, "")}`;
}

export function circlePolygon(lat: number, lon: number, radiusM: number, steps = 64): number[][] {
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  const ring: number[][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  ring[steps] = [...ring[0]];
  return ring;
}

function activeNow(r: Pick<AirspaceRecord, "valid_from" | "valid_to">, now: number) {
  const from = r.valid_from ? Date.parse(r.valid_from) : -Infinity;
  const to = r.valid_to ? Date.parse(r.valid_to) : Infinity;
  return from <= now && to >= now;
}

export function toZones(records: AirspaceRecord[], now: number, sample = false): ZoneCollection {
  const features: ZoneFeature[] = [];
  for (const r of records) {
    if (!activeNow(r, now)) continue;
    const g = r.geometry as { type: string; coordinates: unknown; radius_m?: number };
    let geometry: ZoneFeature["geometry"] | null = null;
    if (g.type === "Polygon") geometry = { type: "Polygon", coordinates: g.coordinates as number[][][] };
    else if (g.type === "MultiPolygon") geometry = { type: "MultiPolygon", coordinates: g.coordinates as number[][][][] };
    else if (g.type === "Point" && typeof g.radius_m === "number") {
      const [lon, lat] = g.coordinates as number[];
      geometry = { type: "Polygon", coordinates: [circlePolygon(lat, lon, g.radius_m)] };
    }
    if (!geometry) continue;
    features.push({
      type: "Feature",
      id: r.id,
      geometry,
      properties: {
        id: r.id,
        name: r.name,
        category: r.category,
        categoryLabel: categoryLabel(r.category),
        severity: RESTRICTIVE.has(r.category) ? "restriction" : "caution",
        limits: zoneLimits(r.lower_limit_m, r.upper_limit_m),
        source: r.source,
        cycle: r.effective_cycle,
        sample,
      },
    });
  }
  // Restrictions are drawn last so they sit on top of wider airspace.
  features.sort((a, b) => (a.properties.severity === b.properties.severity ? 0 : a.properties.severity === "restriction" ? 1 : -1));
  return { type: "FeatureCollection", features };
}

export function parseBbox(v: string | null): [number, number, number, number] | null {
  if (!v) return null;
  const p = v.split(",").map(Number);
  if (p.length !== 4 || !p.every(Number.isFinite)) return null;
  const [w, s, e, n] = p;
  if (w >= e || s >= n || Math.abs(s) > 90 || Math.abs(n) > 90 || w < -180 || e > 180) return null;
  return [w, s, e, n];
}

/** Clearly fictional zones for the demo workspace, near the demo locations in the Peak District. */
export const SAMPLE_ZONES: AirspaceRecord[] = [
  { id: "sample-frz", source: "FlightDesk sample data", category: "FRZ", name: "SAMPLE zone, not real airspace", lower_limit_m: null, upper_limit_m: 610, geometry: { type: "Point", coordinates: [-1.86, 53.33], radius_m: 2500 }, valid_from: null, valid_to: null, effective_cycle: null },
  { id: "sample-danger", source: "FlightDesk sample data", category: "DANGER", name: "SAMPLE danger area, not real", lower_limit_m: null, upper_limit_m: 1830, geometry: { type: "Polygon", coordinates: [[[-1.72, 53.37], [-1.66, 53.37], [-1.66, 53.41], [-1.72, 53.41], [-1.72, 53.37]]] }, valid_from: null, valid_to: null, effective_cycle: null },
  { id: "sample-ctr", source: "FlightDesk sample data", category: "CTR", name: "SAMPLE control zone, not real", lower_limit_m: null, upper_limit_m: 762, geometry: { type: "Polygon", coordinates: [[[-2.0, 53.25], [-1.9, 53.22], [-1.84, 53.27], [-1.93, 53.3], [-2.0, 53.25]]] }, valid_from: null, valid_to: null, effective_cycle: null },
];
