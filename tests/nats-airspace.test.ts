import { describe, expect, it } from "vitest";
import { convertNatsKml, natsCategory, natsLimit, UK_MAX_TERRAIN_M, FL_PRESSURE_MARGIN_M } from "../scripts/convert-airspace.mjs";
import { validateAirspace } from "../scripts/import-aviation.mjs";

const FT = 0.3048;
const placemark = (name: string, upper: string, lower = "SFC") => `
<Placemark><name>${name}</name>
<description>&lt;table&gt;&lt;tr&gt;&lt;td&gt;Upper limit: ${upper}&lt;br/&gt;Lower limit: ${lower}&lt;/td&gt;&lt;/tr&gt;&lt;/table&gt;</description>
<Polygon><outerBoundaryIs><LinearRing><coordinates>-2.7,51.38,0 -2.6,51.38,0 -2.6,51.4,0 -2.7,51.38,0</coordinates></LinearRing></outerBoundaryIs></Polygon>
</Placemark>`;

describe("NATS UAS restriction dataset", () => {
  it("sorts designators into categories", () => {
    expect(natsCategory("EGP611 COULPORT / FASLANE")).toBe("PROHIBITED");
    expect(natsCategory("EGD001 TREVOSE HEAD")).toBe("DANGER");
    expect(natsCategory("EGR1U006B BRISTOL RWY 09")).toBe("FRZ");
    expect(natsCategory("EGR1U078 PORTLAND FRZ")).toBe("FRZ");
    expect(natsCategory("EGR1U049 HMP ASHFIELD")).toBe("RESTRICTED");
    expect(natsCategory("EGR101 ALDERMASTON")).toBe("RESTRICTED");
  });

  it("reads limits conservatively", () => {
    expect(natsLimit("SFC", "lower")).toBeNull();
    expect(natsLimit("UNL", "upper")).toBeNull();
    expect(natsLimit("2000 FT AGL", "upper")).toBe(Math.round(2000 * FT));
    expect(natsLimit("1,000 FT ALT", "upper")).toBe(Math.round(1000 * FT));
    expect(natsLimit("FL 55", "upper")).toBe(Math.round(5500 * FT));
    // Lower limits above sea level / flight levels are lowered by the highest UK terrain (+ pressure margin).
    expect(natsLimit("2000 FT ALT", "lower")).toBeNull();
    expect(natsLimit("FL245", "lower")).toBe(Math.round(24500 * FT - UK_MAX_TERRAIN_M - FL_PRESSURE_MARGIN_M));
  });

  it("converts placemarks into importable features", () => {
    const xml = `<kml><Document>${placemark("EGR1U006B BRISTOL RWY 09", "2000 FT AGL")}${placemark("EGD001 TREVOSE HEAD", "FL55", "FL10")}</Document></kml>`;
    const fc = convertNatsKml(xml);
    expect(fc.features).toHaveLength(2);
    expect(fc.features[0].properties).toMatchObject({ category: "FRZ", name: "EGR1U006B BRISTOL RWY 09", upper_limit_m: 610, source_ref: "nats:EGR1U006B" });
    expect(fc.features[0].properties.lower_limit_m).toBeUndefined();
    expect(fc.features[1].properties.category).toBe("DANGER");
    expect(() => validateAirspace(fc)).not.toThrow();
  });
});
