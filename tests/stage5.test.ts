import { describe, expect, it } from "vitest";
import { billingMissing, mapStripeStatus, planForPrice, priceEnvName, priceIdFor } from "@/lib/billing/prices";
import { estimatedMrr, integrationHealth } from "@/lib/admin/health";
import { parseIntervalMs } from "@/lib/time";
import { escapeHtml, reminderEmail } from "@/lib/email/send";
import { wantsEmail } from "@/lib/data/scheduled";
import { PLANS } from "@/lib/plans";
import { convertKml, convertOpenAip, openAipLimit, UK_MAX_TERRAIN_M, FL_PRESSURE_MARGIN_M } from "../scripts/convert-airspace.mjs";
import { validateAirspace } from "../scripts/import-aviation.mjs";

const env = {
  STRIPE_SECRET_KEY: "sk_test_x",
  STRIPE_WEBHOOK_SECRET: "whsec_x",
  SUPABASE_SECRET_KEY: "sb_secret_x",
  STRIPE_PRICE_PRO_MONTHLY: "price_pm",
  STRIPE_PRICE_PRO_ANNUAL: "price_pa",
  STRIPE_PRICE_PROFESSIONAL_MONTHLY: "price_prm",
  STRIPE_PRICE_PROFESSIONAL_ANNUAL: "price_pra",
  STRIPE_PRICE_TEAMS_MONTHLY: "price_tm",
  STRIPE_PRICE_TEAMS_ANNUAL: "price_ta",
};

describe("billing price mapping", () => {
  it("maps env price ids both ways", () => {
    expect(priceEnvName("professional", "year")).toBe("STRIPE_PRICE_PROFESSIONAL_ANNUAL");
    expect(priceIdFor("teams", "month", env)).toBe("price_tm");
    expect(planForPrice("price_pra", env)).toEqual({ tier: "professional", interval: "year" });
    expect(planForPrice("price_unknown", env)).toBeNull();
  });
  it("lists everything missing before checkout is offered", () => {
    expect(billingMissing(env)).toEqual([]);
    expect(billingMissing({})).toContain("STRIPE_SECRET_KEY");
    expect(billingMissing({ ...env, STRIPE_WEBHOOK_SECRET: "" })).toEqual(["STRIPE_WEBHOOK_SECRET"]);
    expect(billingMissing({ ...env, STRIPE_PRICE_TEAMS_ANNUAL: undefined })).toEqual(["STRIPE_PRICE_TEAMS_ANNUAL"]);
  });
  it("maps Stripe statuses and treats unknown ones as incomplete", () => {
    expect(mapStripeStatus("past_due")).toBe("past_due");
    expect(mapStripeStatus("something_new")).toBe("incomplete");
  });
});

describe("admin health", () => {
  const now = Date.parse("2026-12-17T12:00:00Z");
  it("parses Postgres intervals", () => {
    expect(parseIntervalMs("28 days")).toBe(28 * 86_400_000);
    expect(parseIntervalMs("03:00:00")).toBe(3 * 3_600_000);
    expect(parseIntervalMs("2 days 04:30:00")).toBe(2 * 86_400_000 + 4.5 * 3_600_000);
    expect(parseIntervalMs("nonsense")).toBeNull();
  });
  it("classifies integration health", () => {
    const base = { configured: true, last_success_at: "2026-12-17T11:00:00Z", last_error_at: null, stale_after: "02:00:00" };
    expect(integrationHealth({ ...base, configured: false }, now)).toBe("not_configured");
    expect(integrationHealth(base, now)).toBe("healthy");
    expect(integrationHealth({ ...base, last_success_at: "2026-12-17T08:00:00Z" }, now)).toBe("stale");
    expect(integrationHealth({ ...base, last_error_at: "2026-12-17T11:30:00Z" }, now)).toBe("failing");
    expect(integrationHealth({ ...base, last_success_at: null }, now)).toBe("never_run");
  });
  it("estimates MRR from list prices", () => {
    const prices = Object.fromEntries(PLANS.map((p) => [p.tier, { monthly: p.monthly, annual: p.annual }]));
    const mrr = estimatedMrr([{ tier: "pro", billing_interval: "month" }, { tier: "pro", billing_interval: "year" }], prices);
    expect(mrr).toBeCloseTo(9.99 + 99.9 / 12, 2);
  });
});

describe("reminder emails", () => {
  it("escapes user text and links to the app", () => {
    const m = reminderEmail("Jo <b>Pilot</b>", [{ title: "Maintenance <due>", body: "Props & arms", href: "/app/maintenance/1" }]);
    expect(m.subject).toBe("FlightDesk: Maintenance <due>");
    expect(m.html).toContain("Maintenance &lt;due&gt;");
    expect(m.html).toContain("Props &amp; arms");
    expect(m.html).not.toContain("<b>Pilot</b>");
    expect(m.text).toContain("/app/maintenance/1");
    expect(reminderEmail(null, [{ title: "A", body: null, href: null }, { title: "B", body: null, href: null }]).subject).toBe("FlightDesk: 2 reminders");
    expect(escapeHtml(`"'`)).toBe("&quot;&#39;");
  });
  it("uses the same email defaults as Settings", () => {
    expect(wantsEmail({}, "subscription")).toBe(true);
    expect(wantsEmail({}, "maintenance_due")).toBe(false);
    expect(wantsEmail({ maintenance_due: { email: true } }, "maintenance_due")).toBe(true);
    expect(wantsEmail({ subscription: { email: false } }, "subscription")).toBe(false);
  });
});

describe("free airspace converters", () => {
  const ring = [[0, 51], [0.02, 51], [0.02, 51.02], [0, 51.02], [0, 51]];
  it("converts openAIP limits conservatively to height above ground", () => {
    expect(openAipLimit({ value: 0, unit: 1, referenceDatum: 0 }, "lower")).toBeNull(); // surface
    expect(openAipLimit({ value: 2000, unit: 1, referenceDatum: 0 }, "upper")).toBe(610);
    // 3,500 ft AMSL lower limit: lowered by the highest UK terrain, so treated as from the surface.
    expect(openAipLimit({ value: 3500, unit: 1, referenceDatum: 1 }, "lower")).toBeNull();
    // FL 65 lower: 1981 m minus terrain and pressure margins
    expect(openAipLimit({ value: 65, unit: 6, referenceDatum: 2 }, "lower")).toBe(Math.round(65 * 100 * 0.3048 - UK_MAX_TERRAIN_M - FL_PRESSURE_MARGIN_M));
    // Upper AMSL limits are kept as published (overstates the ceiling, never understates it).
    expect(openAipLimit({ value: 2500, unit: 1, referenceDatum: 1 }, "upper")).toBe(762);
  });
  it("maps openAIP types, skips irrelevant airspace and passes import validation", () => {
    const fc = convertOpenAip({
      items: [
        { _id: "a1", name: "TEST CTR", type: 4, geometry: { type: "Polygon", coordinates: [ring] }, lowerLimit: { value: 0, unit: 1, referenceDatum: 0 }, upperLimit: { value: 2500, unit: 1, referenceDatum: 1 } },
        { _id: "a2", name: "TEST D123", type: 2, geometry: { type: "Polygon", coordinates: [ring] }, lowerLimit: { value: 0, unit: 1, referenceDatum: 0 }, upperLimit: { value: 50, unit: 6, referenceDatum: 2 } },
        { _id: "a3", name: "LONDON FIR", type: 10, geometry: { type: "Polygon", coordinates: [ring] } },
        { _id: "a4", name: "NO GEOMETRY", type: 1 },
      ],
    });
    expect(fc.skipped).toBe(2);
    expect(fc.features.map((f: { properties: { category: string } }) => f.properties.category)).toEqual(["CTR", "DANGER"]);
    const { errors, rows } = validateAirspace(fc);
    expect(errors).toEqual([]);
    expect(rows[0].source_ref).toBe("openaip:a1");
  });
  it("reads KML placemarks (polygons, holes, multi-geometry) into valid features", () => {
    const kml = `<?xml version="1.0"?><kml><Document>
      <Placemark><name>TEST FRZ &amp; RPZ</name><Polygon><outerBoundaryIs><LinearRing><coordinates>0,51,0 0.02,51,0 0.02,51.02,0 0,51.02,0</coordinates></LinearRing></outerBoundaryIs>
        <innerBoundaryIs><LinearRing><coordinates>0.005,51.005 0.01,51.005 0.01,51.01 0.005,51.005</coordinates></LinearRing></innerBoundaryIs></Polygon></Placemark>
      <Placemark><name><![CDATA[TWO PART]]></name><MultiGeometry>
        <Polygon><outerBoundaryIs><LinearRing><coordinates>1,52 1.01,52 1.01,52.01 1,52</coordinates></LinearRing></outerBoundaryIs></Polygon>
        <Polygon><outerBoundaryIs><LinearRing><coordinates>2,52 2.01,52 2.01,52.01 2,52</coordinates></LinearRing></outerBoundaryIs></Polygon>
      </MultiGeometry></Placemark>
      <Placemark><name>A point</name><Point><coordinates>0,51</coordinates></Point></Placemark>
    </Document></kml>`;
    const fc = convertKml(kml, { category: "FRZ", upperM: 122 });
    expect(fc.skipped).toBe(1);
    expect(fc.features[0].properties.name).toBe("TEST FRZ & RPZ");
    expect(fc.features[0].geometry.coordinates).toHaveLength(2); // outer ring + hole, closed automatically
    expect(fc.features[1].geometry.type).toBe("MultiPolygon");
    const { errors } = validateAirspace(fc);
    expect(errors).toEqual([]);
  });
});
