import { describe, expect, it } from "vitest";
import { circlePolygon, parseBbox, SAMPLE_ZONES, toZones, zoneLimits } from "@/lib/aviation/zones";
import type { AirspaceRecord } from "@/lib/aviation/evaluate";

const base: AirspaceRecord = { id: "z1", source: "TEST", category: "CTR", name: "Test CTR", lower_limit_m: null, upper_limit_m: 762, geometry: { type: "Polygon", coordinates: [[[0, 51], [0.1, 51], [0.1, 51.1], [0, 51]]] }, valid_from: null, valid_to: null, effective_cycle: "2601" };
const now = Date.parse("2026-12-17T12:00:00Z");

describe("airspace zones for the map", () => {
  it("colours restrictive categories red and others amber, restrictions drawn on top", () => {
    const fc = toZones([{ ...base, id: "frz", category: "FRZ" }, base], now);
    expect(fc.features.map((f) => [f.properties.id, f.properties.severity])).toEqual([["z1", "caution"], ["frz", "restriction"]]);
    expect(fc.features[1].properties.categoryLabel).toBe("Flight Restriction Zone");
  });
  it("turns circles into closed polygons", () => {
    const fc = toZones([{ ...base, geometry: { type: "Point", coordinates: [-1, 52], radius_m: 2000 } }], now);
    const ring = (fc.features[0].geometry.coordinates as number[][][])[0];
    expect(ring).toHaveLength(65);
    expect(ring[0]).toEqual(ring[64]);
    expect(circlePolygon(52, -1, 1000)[16][1]).toBeCloseTo(52 + 1000 / 111_320, 6);
  });
  it("leaves out zones outside their validity period", () => {
    const fc = toZones([{ ...base, valid_to: "2026-12-01T00:00:00Z" }, { ...base, id: "later", valid_from: "2027-01-01T00:00:00Z" }, { ...base, id: "now", valid_from: "2026-12-01T00:00:00Z", valid_to: "2027-01-01T00:00:00Z" }], now);
    expect(fc.features.map((f) => f.properties.id)).toEqual(["now"]);
  });
  it("describes height limits in metres and feet", () => {
    expect(zoneLimits(null, 762)).toBe("Surface to 762 m (2,500 ft)");
    expect(zoneLimits(305, null)).toBe("305 m (1,001 ft) to no upper limit");
  });
  it("validates the map area", () => {
    expect(parseBbox("-2,53,-1,54")).toEqual([-2, 53, -1, 54]);
    expect(parseBbox("-1,53,-2,54")).toBeNull();
    expect(parseBbox("a,b,c,d")).toBeNull();
    expect(parseBbox(null)).toBeNull();
  });
  it("labels sample zones as not real", () => {
    const fc = toZones(SAMPLE_ZONES, now, true);
    expect(fc.features).toHaveLength(3);
    for (const f of fc.features) {
      expect(f.properties.sample).toBe(true);
      expect(f.properties.name).toMatch(/SAMPLE.*not real/);
    }
  });
});
