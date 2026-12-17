/** Shared location helpers (client and server). */
export type PickedLocation = { lat: number; lon: number; label: string; postcode?: string | null };
export type SavedLocation = { id: string; name: string; latitude: number; longitude: number; postcode: string | null; sample?: boolean };

/** Accepts "51.5014, -0.1419" style decimal coordinates. */
export function parseCoordinates(input: string): { lat: number; lon: number } | null {
  const m = input.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}

/** Rough UK bounding box, for an "outside the UK" notice. */
export function inUkBounds(lat: number, lon: number) {
  return lat >= 49.8 && lat <= 60.95 && lon >= -8.7 && lon <= 1.8;
}

export function formatCoords(lat: number, lon: number) {
  return `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
}

export function locationFromParams(sp: Record<string, string | string[] | undefined>): PickedLocation | null {
  const lat = Number(sp.lat);
  const lon = Number(sp.lon);
  if (typeof sp.lat !== "string" || typeof sp.lon !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  const label = typeof sp.label === "string" && sp.label.trim() ? sp.label.trim().slice(0, 120) : formatCoords(lat, lon);
  return { lat, lon, label };
}
