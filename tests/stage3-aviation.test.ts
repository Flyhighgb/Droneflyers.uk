import { describe, expect, it } from "vitest";
import { relate, haversineM } from "@/lib/aviation/geo";
import { checkFreshness, evaluateAirspace, evaluateNotams, type AirspaceRecord, type NotamRecord } from "@/lib/aviation/evaluate";
import { intervalMs } from "@/lib/providers/aviation";
import { validateAirspace, validateNotams } from "../scripts/import-aviation.mjs";

// Fictional test geometry near 0,51 (not real airspace).
const square = { type: "Polygon" as const, coordinates: [[[0, 51], [0.02, 51], [0.02, 51.02], [0, 51.02], [0, 51]]] as [number, number][][] };
const rec = (o: Partial<AirspaceRecord>): AirspaceRecord => ({
  id: "a1", source: "TEST", category: "FRZ", name: "Test zone", lower_limit_m: null, upper_limit_m: 610, geometry: square, valid_from: null, valid_to: null, effective_cycle: "T1", ...o,
});
const win = (lat: number, lon: number, heightM = 60) => ({ lat, lon, heightM, start: new Date("2026-12-18T12:00:00Z"), end: new Date("2026-12-18T13:00:00Z") });

describe("geometry", () => {
  it("point in polygon and distance", () => {
    expect(relate(square, 51.01, 0.01).inside).toBe(true);
    const out = relate(square, 51.01, 0.03);
    expect(out.inside).toBe(false);
    expect(out.distanceM).toBeGreaterThan(650);
    expect(out.distanceM).toBeLessThan(750); // 0.01° lon at 51° ≈ 700 m
  });
  it("circles", () => {
    const c = { type: "Point" as const, coordinates: [0, 51] as [number, number], radius_m: 2000 };
    expect(relate(c, 51.01, 0).inside).toBe(true);
    expect(Math.round(relate(c, 51.03, 0).distanceM)).toBe(Math.round(haversineM(51.03, 0, 51, 0) - 2000));
  });
  it("holes are outside", () => {
    const withHole = { type: "Polygon" as const, coordinates: [square.coordinates[0], [[0.005, 51.005], [0.015, 51.005], [0.015, 51.015], [0.005, 51.015], [0.005, 51.005]]] as [number, number][][] };
    expect(relate(withHole, 51.01, 0.01).inside).toBe(false);
  });
});

describe("airspace evaluation", () => {
  it("inside an FRZ is a restriction", () => {
    const f = evaluateAirspace([rec({})], win(51.01, 0.01));
    expect(f[0]).toMatchObject({ status: "restriction", title: "Inside Flight Restriction Zone: Test zone" });
  });
  it("inside a CTR is caution, not restriction", () => {
    expect(evaluateAirspace([rec({ category: "CTR" })], win(51.01, 0.01))[0].status).toBe("caution");
  });
  it("airspace starting above the planned height is info", () => {
    expect(evaluateAirspace([rec({ lower_limit_m: 300 })], win(51.01, 0.01, 100))[0]).toMatchObject({ status: "info", title: "Below Flight Restriction Zone: Test zone" });
  });
  it("nearby restrictive airspace is caution; far away is ignored", () => {
    expect(evaluateAirspace([rec({})], win(51.01, 0.03))[0].status).toBe("caution");
    expect(evaluateAirspace([rec({})], win(51.01, 0.2))).toHaveLength(0);
  });
  it("respects validity periods", () => {
    expect(evaluateAirspace([rec({ valid_to: "2026-12-01T00:00:00Z" })], win(51.01, 0.01))).toHaveLength(0);
  });
});

describe("NOTAM evaluation", () => {
  const n = (o: Partial<NotamRecord>): NotamRecord => ({
    id: "n1", source: "TEST", notam_id: "T0001/26", q_code: null, latitude: 51.01, longitude: 0.01, radius_nm: 1, lower_limit_ft: 0, upper_limit_ft: 2000,
    valid_from: "2026-12-18T11:00:00Z", valid_to: "2026-12-18T15:00:00Z", raw_text: "TEST ONLY", ...o,
  });
  it("covers the location during the flight", () => {
    expect(evaluateNotams([n({})], win(51.01, 0.01))[0]).toMatchObject({ status: "caution", title: "NOTAM T0001/26 covers this location" });
  });
  it("ignores NOTAMs outside the flight window", () => {
    expect(evaluateNotams([n({ valid_to: "2026-12-18T11:30:00Z" })], win(51.01, 0.01))).toHaveLength(0);
  });
});

describe("freshness", () => {
  const now = new Date("2026-12-18T12:00:00Z");
  it("requires configured, loaded and recent data", () => {
    expect(checkFreshness(null, now, "airspace").ok).toBe(false);
    expect(checkFreshness({ configured: true, last_success_at: null, stale_after_ms: 1 }, now, "airspace").ok).toBe(false);
    const stale = checkFreshness({ configured: true, last_success_at: "2026-12-18T08:00:00Z", stale_after_ms: 3 * 3600_000 }, now, "NOTAM");
    expect(stale.ok).toBe(false);
    expect(checkFreshness({ configured: true, last_success_at: "2026-12-18T10:00:00Z", stale_after_ms: 3 * 3600_000 }, now, "NOTAM").ok).toBe(true);
  });
  it("parses Postgres intervals", () => {
    expect(intervalMs("28 days")).toBe(28 * 86_400_000);
    expect(intervalMs("03:00:00")).toBe(3 * 3_600_000);
    expect(intervalMs("1 day 02:30:00")).toBe(86_400_000 + 2.5 * 3_600_000);
  });
});

describe("import validation", () => {
  it("accepts valid features and computes bounding boxes", () => {
    const { errors, rows } = validateAirspace({ type: "FeatureCollection", features: [{ type: "Feature", properties: { category: "FRZ", name: "Z", upper_limit_ft: 2000 }, geometry: square }, { type: "Feature", properties: { category: "DANGER", name: "C", radius_m: 1000 }, geometry: { type: "Point", coordinates: [0, 51] } }] });
    expect(errors).toEqual([]);
    expect(rows[0]).toMatchObject({ min_lat: 51, max_lat: 51.02, min_lon: 0, max_lon: 0.02 });
    expect(Math.round(rows[0].upper_limit_m)).toBe(610);
    expect(rows[1].geometry.radius_m).toBe(1000);
  });
  it("rejects bad records", () => {
    const { errors } = validateAirspace({ type: "FeatureCollection", features: [{ properties: { category: "MADEUP", name: "" }, geometry: { type: "Polygon", coordinates: [[[0, 0], [1, 1]]] } }] });
    expect(errors.length).toBe(3);
    expect(validateNotams([{ notam_id: "x" }]).errors.length).toBeGreaterThan(0);
  });
});
