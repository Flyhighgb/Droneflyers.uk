/**
 * Turns stored airspace and NOTAM records into briefing findings for one
 * flight. Pure and unit-tested. Wording never says a flight is permitted;
 * the best possible result is "nothing found in the data".
 * Relative imports only: also used by the import script.
 */
import { relate, type Geometry } from "./geo";

export type AirspaceRecord = {
  id: string;
  source: string;
  category: string; // FRZ, CTR, ATZ, DANGER, RESTRICTED, PROHIBITED, RA(T), TRA, OTHER
  name: string;
  lower_limit_m: number | null;
  upper_limit_m: number | null;
  geometry: Geometry;
  valid_from: string | null;
  valid_to: string | null;
  effective_cycle: string | null;
};

export type NotamRecord = {
  id: string;
  source: string;
  notam_id: string;
  q_code: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_nm: number | null;
  lower_limit_ft: number | null;
  upper_limit_ft: number | null;
  valid_from: string | null;
  valid_to: string | null;
  raw_text: string;
};

export type Finding = { status: "restriction" | "caution" | "info"; title: string; detail: string; ref?: string };

/** Categories where being inside, at an overlapping height, is reported as a restriction. */
export const RESTRICTIVE = new Set(["FRZ", "PROHIBITED", "RESTRICTED", "DANGER", "RA(T)"]);
/** Proximity reported for awareness. A reporting distance, not a legal buffer. */
export const NEARBY_M = 1000;
const FT = 0.3048;
const NM = 1852;

const CATEGORY_LABEL: Record<string, string> = {
  FRZ: "Flight Restriction Zone",
  CTR: "Control zone",
  ATZ: "Aerodrome traffic zone",
  DANGER: "Danger area",
  RESTRICTED: "Restricted area",
  PROHIBITED: "Prohibited area",
  "RA(T)": "Temporary restricted area",
  TRA: "Temporary reserved area",
};
export const categoryLabel = (c: string) => CATEGORY_LABEL[c] ?? c;

function fmtM(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;
}

function activeAt(validFrom: string | null, validTo: string | null, start: Date, end: Date) {
  const from = validFrom ? Date.parse(validFrom) : -Infinity;
  const to = validTo ? Date.parse(validTo) : Infinity;
  return from <= end.getTime() && to >= start.getTime();
}

export type FlightWindow = { lat: number; lon: number; heightM: number; start: Date; end: Date };

export function evaluateAirspace(records: AirspaceRecord[], f: FlightWindow): Finding[] {
  const out: Finding[] = [];
  for (const a of records) {
    if (!activeAt(a.valid_from, a.valid_to, f.start, f.end)) continue;
    const rel = relate(a.geometry, f.lat, f.lon);
    if (!rel.inside && rel.distanceM > NEARBY_M) continue;
    const label = `${categoryLabel(a.category)}: ${a.name}`;
    const lower = a.lower_limit_m ?? 0;
    const upper = a.upper_limit_m ?? Infinity;
    const vertical = lower <= f.heightM && upper >= 0;
    const limits = `${a.lower_limit_m == null ? "surface" : `${Math.round(lower)} m`} to ${a.upper_limit_m == null ? "unlimited" : `${Math.round(upper)} m`}`;
    if (rel.inside && vertical) {
      out.push({
        status: RESTRICTIVE.has(a.category) ? "restriction" : "caution",
        title: `Inside ${label}`,
        detail: RESTRICTIVE.has(a.category)
          ? `The flight area is inside this ${categoryLabel(a.category).toLowerCase()} (${limits}). Flying here needs permission from the relevant authority, or may not be allowed at all.`
          : `The flight area is inside this airspace (${limits}). Permission from the air traffic unit or aerodrome may be required.`,
        ref: a.id,
      });
    } else if (rel.inside) {
      out.push({ status: "info", title: `Below ${label}`, detail: `This airspace starts at ${Math.round(lower)} m, above your planned maximum height of ${f.heightM} m.`, ref: a.id });
    } else {
      out.push({
        status: RESTRICTIVE.has(a.category) && vertical ? "caution" : "info",
        title: `${label} ${fmtM(rel.distanceM)} away`,
        detail: `The boundary is ${fmtM(rel.distanceM)} from your location (${limits}). Check the boundary carefully if you'll fly towards it.`,
        ref: a.id,
      });
    }
  }
  return out.sort((x, y) => rank(y.status) - rank(x.status));
}

export function evaluateNotams(records: NotamRecord[], f: FlightWindow): Finding[] {
  const out: Finding[] = [];
  for (const n of records) {
    if (!activeAt(n.valid_from, n.valid_to, f.start, f.end)) continue;
    if (n.latitude == null || n.longitude == null || n.radius_nm == null) continue;
    const rel = relate({ type: "Point", coordinates: [n.longitude, n.latitude], radius_m: n.radius_nm * NM }, f.lat, f.lon);
    if (!rel.inside && rel.distanceM > NEARBY_M) continue;
    const lowerM = (n.lower_limit_ft ?? 0) * FT;
    const vertical = lowerM <= f.heightM;
    const when = `${n.valid_from ? new Date(n.valid_from).toISOString().slice(0, 16).replace("T", " ") : "?"} to ${n.valid_to ? new Date(n.valid_to).toISOString().slice(0, 16).replace("T", " ") : "permanent"} UTC`;
    out.push({
      status: rel.inside && vertical ? "caution" : "info",
      title: rel.inside ? `NOTAM ${n.notam_id} covers this location` : `NOTAM ${n.notam_id} ${fmtM(rel.distanceM)} away`,
      detail: `${when}. ${n.raw_text.slice(0, 400)}`,
      ref: n.id,
    });
  }
  return out.sort((x, y) => rank(y.status) - rank(x.status));
}

function rank(s: Finding["status"]) {
  return s === "restriction" ? 2 : s === "caution" ? 1 : 0;
}

export type Freshness = { ok: true } | { ok: false; reason: string };

/** Data must be marked as configured and refreshed within its stale period. */
export function checkFreshness(
  status: { configured: boolean; last_success_at: string | null; stale_after_ms: number } | null,
  now: Date,
  what: string,
): Freshness {
  if (!status || !status.configured) return { ok: false, reason: `No licensed ${what} source is connected yet, so FlightDesk cannot check ${what} for this flight.` };
  if (!status.last_success_at) return { ok: false, reason: `The ${what} data has never been loaded successfully.` };
  const age = now.getTime() - Date.parse(status.last_success_at);
  if (age > status.stale_after_ms)
    return { ok: false, reason: `The ${what} data is out of date (last updated ${new Date(status.last_success_at).toISOString().slice(0, 16).replace("T", " ")} UTC), so it isn't used.` };
  return { ok: true };
}
