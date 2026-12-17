import "server-only";

/**
 * UK location search via postcodes.io (open data under the Open Government
 * Licence, includes OS Open Names for place search). UK only.
 */
export type Place = { label: string; detail: string; lat: number; lon: number; kind: "postcode" | "place" };

const BASE = process.env.POSTCODES_IO_URL ?? "https://api.postcodes.io";
export const GEOCODER_SOURCE = { name: "postcodes.io (ONS / OS Open Names)", url: "https://postcodes.io", licence: "Open Government Licence" };

const POSTCODE = /^[A-Z]{1,2}[0-9][A-Z0-9]?\s*[0-9][A-Z]{2}$/i;
const OUTCODE = /^[A-Z]{1,2}[0-9][A-Z0-9]?$/i;

export function geocoderEnabled() {
  return process.env.GEOCODER !== "off";
}

async function get<T>(path: string): Promise<T | null> {
  const res = await fetch(`${BASE}${path}`, { headers: { Accept: "application/json" }, next: { revalidate: 86400 }, signal: AbortSignal.timeout(6000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`postcodes.io ${res.status}`);
  return (await res.json()) as T;
}

type PostcodeResult = { postcode: string; latitude: number | null; longitude: number | null; admin_district: string | null; region: string | null; country: string };
type PlaceResult = { name_1: string; local_type: string; latitude: number; longitude: number; district_borough: string | null; county_unitary: string | null; region: string | null; country: string };
type OutcodeResult = { outcode: string; latitude: number; longitude: number; admin_district: string[] };

export async function searchPlaces(q: string): Promise<Place[]> {
  const query = q.trim().slice(0, 80);
  if (query.length < 2) return [];
  if (POSTCODE.test(query)) {
    const r = await get<{ result: PostcodeResult }>(`/postcodes/${encodeURIComponent(query)}`);
    const p = r?.result;
    if (!p || p.latitude == null || p.longitude == null) return [];
    return [{ label: p.postcode, detail: [p.admin_district, p.country].filter(Boolean).join(", "), lat: p.latitude, lon: p.longitude, kind: "postcode" }];
  }
  if (OUTCODE.test(query)) {
    const r = await get<{ result: OutcodeResult }>(`/outcodes/${encodeURIComponent(query)}`);
    if (r?.result) return [{ label: r.result.outcode, detail: `Postcode district · ${r.result.admin_district.slice(0, 2).join(", ")}`, lat: r.result.latitude, lon: r.result.longitude, kind: "postcode" }];
  }
  const r = await get<{ result: PlaceResult[] | null }>(`/places?q=${encodeURIComponent(query)}&limit=8`);
  return (r?.result ?? []).map((p) => ({
    label: p.name_1,
    detail: [p.local_type, p.district_borough ?? p.county_unitary, p.country].filter(Boolean).join(" · "),
    lat: p.latitude,
    lon: p.longitude,
    kind: "place" as const,
  }));
}

export async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  const r = await get<{ result: PostcodeResult[] | null }>(`/postcodes?lon=${lon}&lat=${lat}&limit=1&radius=2000`);
  const p = r?.result?.[0];
  return p ? [p.postcode, p.admin_district].filter(Boolean).join(", ") : null;
}
