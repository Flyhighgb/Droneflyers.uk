import { describe, expect, it } from "vitest";
import { bboxTooLarge, circlePolygon, formatLimits, intersectsBbox, parseBbox, sampleZoneRecords, SAMPLE_CENTRE, zoneLevel, zonesFromRecords } from "@/lib/aviation/zones";
import type { AirspaceRecord } from "@/lib/aviation/evaluate";

const rec = (over: Partial<AirspaceRecord>): AirspaceRecord => ({
  id: "a",
  source: "Test",
  category: "FRZ",
  name: "Test zone",
  lower_limit_m: null,
  upper_limit_m: 610,
  geometry: { type: "Point", coordinates: [-1, 53], radius_m: 5000 },
  valid_from: null,
  valid_to: null,
  effective_cycle: "2613",
  ...over,
});

describe("zone levels", () => {
  it("colours restrictive categories red and controlled airspace amber", () => {
    for (const c of ["FRZ", "PROHIBITED", "RESTRICTED", "DANGER", "RA(T)"]) expect(zoneLevel(c)).toBe("restriction");
    for (const c of ["CTR", "ATZ", "TRA"]) expect(zoneLevel(c)).toBe("caution");
    expect(zoneLevel("OTHER")).toBe("info");
  });
});

describe("zonesFromRecords", () => {
  const now = new Date("2026-12-17T12:00:00Z");

  it("turns circles into closed polygons", () => {
    const fc = zonesFromRecords([rec({})], now);
    expect(fc.features).toHaveLength(1);
    const ring = (fc.features[0].geometry as { coordinates: number[][][] }).coordinates[0];
    expect(ring.length).toBe(65);
    expect(ring[0]).toEqual(ring[64]);
  });

  it("leaves out expired and not-yet-valid records", () => {
    const fc = zonesFromRecords(
      [rec({ id: "old", valid_to: "2026-12-01T00:00:00Z" }), rec({ id: "future", valid_from: "2027-01-01T00:00:00Z" }), rec({ id: "now", valid_from: "2026-12-01T00:00:00Z", valid_to: "2027-01-01T00:00:00Z" })],
      now,
    );
    expect(fc.features.map((f) => f.properties.id)).toEqual(["now"]);
  });

  it("draws red zones last so they sit on top", () => {
    const fc = zonesFromRecords([rec({ id: "frz" }), rec({ id: "ctr", category: "CTR" }), rec({ id: "other", category: "OTHER" })], now);
    expect(fc.features.map((f) => f.properties.id)).toEqual(["other", "ctr", "frz"]);
    expect(fc.features.map((f) => f.id)).toEqual([0, 1, 2]);
  });

  it("formats height limits in metres and feet", () => {
    expect(formatLimits(null, 610)).toBe("Surface to 610 m (2,001 ft)");
    expect(formatLimits(150, null)).toBe("150 m (492 ft) to unlimited");
  });
});

describe("map area", () => {
  it("parses and validates bbox", () => {
    expect(parseBbox("-2,53,-1,54")).toEqual({ west: -2, south: 53, east: -1, north: 54 });
    expect(parseBbox("-1,53,-2,54")).toBeNull();
    expect(parseBbox("a,b,c,d")).toBeNull();
    expect(parseBbox(null)).toBeNull();
    expect(bboxTooLarge({ west: -6, south: 50, east: 2, north: 56 })).toBe(true);
    expect(bboxTooLarge({ west: -2, south: 53, east: -1, north: 54 })).toBe(false);
  });

  it("checks circle and polygon overlap with the visible area", () => {
    const b = { west: -1.1, south: 52.9, east: -0.9, north: 53.1 };
    expect(intersectsBbox({ type: "Point", coordinates: [-1.2, 53], radius_m: 10_000 }, b)).toBe(true);
    expect(intersectsBbox({ type: "Point", coordinates: [-2, 53], radius_m: 1_000 }, b)).toBe(false);
  });

  it("builds a polygon circle of the right size", () => {
    const ring = circlePolygon(0, 0, 1000)[0];
    expect(Math.abs(ring[0][0] - 1000 / 111_320)).toBeLessThan(1e-5);
  });
});

describe("demo sample zones", () => {
  it("are clearly labelled as samples and near the sample centre", () => {
    const fc = zonesFromRecords(sampleZoneRecords(), new Date(), { sample: true });
    expect(fc.features.length).toBeGreaterThanOrEqual(4);
    for (const f of fc.features) {
      expect(f.properties.name.startsWith("SAMPLE")).toBe(true);
      expect(f.properties.sample).toBe(true);
    }
    const b = { west: SAMPLE_CENTRE.lon - 0.5, south: SAMPLE_CENTRE.lat - 0.3, east: SAMPLE_CENTRE.lon + 0.5, north: SAMPLE_CENTRE.lat + 0.3 };
    expect(sampleZoneRecords().every((r) => intersectsBbox(r.geometry, b))).toBe(true);
  });
});
