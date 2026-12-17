/**
 * Small geometry helpers for airspace checks. Uses a local equirectangular
 * projection around the test point, which is accurate to well under 1% at
 * the distances that matter for drone flights (tens of kilometres).
 * Relative imports only: also used by the import script.
 */
export type Position = [number, number]; // [lon, lat]
export type Geometry =
  | { type: "Polygon"; coordinates: Position[][] }
  | { type: "MultiPolygon"; coordinates: Position[][][] }
  | { type: "Point"; coordinates: Position; radius_m: number }; // circle (FRZ-style)

const R = 6_371_008.8;
const rad = Math.PI / 180;

/** Great-circle distance in metres. */
export function haversineM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

function project(lat0: number, lon0: number) {
  const kx = Math.cos(lat0 * rad) * R * rad;
  const ky = R * rad;
  return ([lon, lat]: Position): [number, number] => [(lon - lon0) * kx, (lat - lat0) * ky];
}

function inRing(ring: [number, number][]) {
  // Point is at the origin after projection.
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > 0 !== yj > 0 && 0 < ((xj - xi) * (0 - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function segDist([ax, ay]: [number, number], [bx, by]: [number, number]) {
  const dx = bx - ax;
  const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

function polygonRelation(poly: Position[][], p: (q: Position) => [number, number]) {
  const rings = poly.map((r) => r.map(p));
  const inside = rings.length > 0 && inRing(rings[0]) && !rings.slice(1).some(inRing);
  let edge = Infinity;
  for (const ring of rings) for (let i = 1; i < ring.length; i++) edge = Math.min(edge, segDist(ring[i - 1], ring[i]));
  return { inside, distanceM: inside ? 0 : edge };
}

/**
 * Whether a point is inside a geometry, and its distance (metres) to the
 * geometry's boundary when outside.
 */
export function relate(g: Geometry, lat: number, lon: number): { inside: boolean; distanceM: number } {
  if (g.type === "Point") {
    const d = haversineM(lat, lon, g.coordinates[1], g.coordinates[0]);
    return { inside: d <= g.radius_m, distanceM: Math.max(0, d - g.radius_m) };
  }
  const p = project(lat, lon);
  if (g.type === "Polygon") return polygonRelation(g.coordinates, p);
  let best = { inside: false, distanceM: Infinity };
  for (const poly of g.coordinates) {
    const r = polygonRelation(poly, p);
    if (r.inside) return r;
    if (r.distanceM < best.distanceM) best = r;
  }
  return best;
}

/** Bounding box [minLat, minLon, maxLat, maxLon]. */
export function bbox(g: Geometry): [number, number, number, number] {
  if (g.type === "Point") {
    const dLat = g.radius_m / 111_320;
    const dLon = g.radius_m / (111_320 * Math.cos(g.coordinates[1] * rad));
    return [g.coordinates[1] - dLat, g.coordinates[0] - dLon, g.coordinates[1] + dLat, g.coordinates[0] + dLon];
  }
  const pts = g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [lon, lat] of pts) {
    a = Math.min(a, lat);
    b = Math.min(b, lon);
    c = Math.max(c, lat);
    d = Math.max(d, lon);
  }
  return [a, b, c, d];
}
