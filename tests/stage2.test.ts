import { describe, expect, it } from "vitest";
import { parseOpenMeteo, openMeteoUrls } from "@/lib/weather/open-meteo";
import { assessHour } from "@/lib/weather/assessment";
import { confidenceFromSpread, hourAt, windAtHeight, type HourlyPoint } from "@/lib/weather/types";
import { demoForecast } from "@/lib/weather/demo";
import { buildBriefing, type BriefingInput } from "@/lib/briefing";
import { sunTimes, isNightUk } from "@/lib/sun";
import { zonedToUtc, utcToZoned } from "@/lib/time";
import { parseCoordinates } from "@/lib/location";
import { csvCell, logbookCsv } from "@/lib/reports/logbook";

const T0 = 1797595200; // 2026-12-18T12:00:00Z
const fixture = {
  latitude: 51.5,
  longitude: -0.12,
  timezone: "Europe/London",
  utc_offset_seconds: 0,
  hourly: {
    time: [T0, T0 + 3600],
    temperature_2m: [6.2, 5.9],
    precipitation_probability: [10, 60],
    precipitation: [0, 0.4],
    cloud_cover: [40, 90],
    visibility: [24000, 9000],
    wind_speed_10m: [14.4, 22.1],
    wind_direction_10m: [225, 240],
    wind_gusts_10m: [27, 41],
    wind_speed_80m: [20, 30],
    wind_speed_120m: [23, 34],
    weather_code: [2, 61],
  },
  daily: { time: [T0 - 12 * 3600], sunrise: [T0 - 4 * 3600], sunset: [T0 + 4 * 3600] },
};
const models = { latitude: 51.5, longitude: -0.12, hourly: { time: [T0, T0 + 3600], wind_speed_10m_ukmo_seamless: [14, 20], wind_speed_10m_ecmwf_ifs025: [17, 33] } };

const hour = (o: Partial<HourlyPoint> = {}): HourlyPoint => ({
  time: new Date(T0 * 1000).toISOString(),
  tempC: 6,
  precipProb: 10,
  precipMm: 0,
  cloudPct: 40,
  visibilityM: 20000,
  windKmh: 15,
  windDir: 225,
  gustKmh: 25,
  wind80Kmh: 20,
  wind120Kmh: 24,
  weatherCode: 2,
  ...o,
});

describe("Open-Meteo parsing", () => {
  it("parses hourly, daily and model spread", () => {
    const f = parseOpenMeteo(fixture, models, new Date("2026-12-18T11:00:00Z"));
    expect(f.mode).toBe("live");
    expect(f.hours).toHaveLength(2);
    expect(f.hours[0]).toMatchObject({ time: "2026-12-18T12:00:00.000Z", windKmh: 14.4, gustKmh: 27, wind120Kmh: 23, modelSpreadKmh: 3 });
    expect(f.hours[1].modelSpreadKmh).toBe(13);
    expect(f.confidenceModels).toEqual(["ukmo_seamless", "ecmwf_ifs025"]);
    expect(f.days[0]).toEqual({ date: "2026-12-18", sunrise: "2026-12-18T08:00:00.000Z", sunset: "2026-12-18T16:00:00.000Z" });
    expect(f.source.attribution).toContain("CC BY 4.0");
    expect(f.source.retrievedAt).toBe("2026-12-18T11:00:00.000Z");
  });
  it("works without the model comparison", () => {
    const f = parseOpenMeteo(fixture, null, new Date());
    expect(f.confidenceModels).toBeNull();
    expect(f.hours[0].modelSpreadKmh).toBeUndefined();
  });
  it("rejects error responses", () => {
    expect(() => parseOpenMeteo({ latitude: 0, longitude: 0, error: true, reason: "bad" }, null, new Date())).toThrow("bad");
  });
  it("uses the commercial endpoint only with a key", () => {
    expect(openMeteoUrls(51.5, -0.1, 7).main).toContain("https://api.open-meteo.com/");
    const paid = openMeteoUrls(51.5, -0.1, 7, "k123");
    expect(paid.main).toContain("customer-api.open-meteo.com");
    expect(paid.main).toContain("apikey=k123");
    expect(paid.models).toContain("models=ukmo_seamless%2Cecmwf_ifs025");
  });
  it("confidence bands and hour lookup", () => {
    expect(confidenceFromSpread(3)).toBe("high");
    expect(confidenceFromSpread(8)).toBe("medium");
    expect(confidenceFromSpread(13)).toBe("low");
    expect(confidenceFromSpread(undefined)).toBe("unknown");
    const f = parseOpenMeteo(fixture, null, new Date());
    expect(hourAt(f, new Date("2026-12-18T12:59:00Z"))?.windKmh).toBe(14.4);
    expect(hourAt(f, new Date("2026-12-19T12:00:00Z"))).toBeNull();
    expect(windAtHeight(hour(), 100).level).toBe(80);
    expect(windAtHeight(hour(), 120).kmh).toBe(24);
  });
});

describe("aircraft assessment", () => {
  it("never invents limits", () => {
    const a = assessHour(hour(), {});
    expect(a.status).toBe("incomplete");
    expect(a.checks.every((c) => c.status === "no_limit")).toBe(true);
  });
  it("prefers the pilot's own limits over manufacturer figures", () => {
    const a = assessHour(hour({ windKmh: 30 }), { limits: { max_wind_kmh: 25 }, manufacturer: { max_wind_kmh: 38 } });
    const wind = a.checks.find((c) => c.key === "wind")!;
    expect(wind).toMatchObject({ limit: 25, limitSource: "your limit", status: "exceeds" });
    expect(a.status).toBe("exceeds");
  });
  it("falls back to manufacturer figures and reports within", () => {
    const a = assessHour(hour({ windKmh: 20, gustKmh: 30 }), { manufacturer: { max_wind_kmh: 38, min_temp_c: -10 } });
    expect(a.status).toBe("within");
    expect(a.headline).toMatch(/not a judgement that conditions are safe/);
  });
  it("uses wind at the planned height", () => {
    const a = assessHour(hour({ windKmh: 10, wind120Kmh: 40 }), { limits: { max_wind_kmh: 30 } }, 120);
    expect(a.checks[0]).toMatchObject({ label: "Wind at 120 m", value: 40, status: "exceeds" });
  });
});

describe("sun and time", () => {
  it("London sunrise/sunset in December are plausible", () => {
    const s = sunTimes(new Date("2026-12-18T12:00:00Z"), 51.5074, -0.1278);
    const rise = s.sunrise!.getUTCHours() * 60 + s.sunrise!.getUTCMinutes();
    const set = s.sunset!.getUTCHours() * 60 + s.sunset!.getUTCMinutes();
    expect(rise).toBeGreaterThan(8 * 60);
    expect(rise).toBeLessThan(8 * 60 + 10);
    expect(set).toBeGreaterThan(15 * 60 + 47);
    expect(set).toBeLessThan(15 * 60 + 57);
    expect(isNightUk(new Date("2026-12-18T17:00:00Z"), s)).toBe(true);
    expect(isNightUk(new Date("2026-12-18T12:00:00Z"), s)).toBe(false);
  });
  it("converts UK local time across BST", () => {
    expect(zonedToUtc("2026-07-01", "14:00").toISOString()).toBe("2026-07-01T13:00:00.000Z");
    expect(zonedToUtc("2026-12-18", "14:00").toISOString()).toBe("2026-12-18T14:00:00.000Z");
    expect(utcToZoned(new Date("2026-07-01T23:30:00Z"))).toEqual({ date: "2026-07-02", time: "00:30" });
  });
  it("parses coordinates", () => {
    expect(parseCoordinates("51.5014, -0.1419")).toEqual({ lat: 51.5014, lon: -0.1419 });
    expect(parseCoordinates("SW1A 1AA")).toBeNull();
    expect(parseCoordinates("95, 0")).toBeNull();
  });
});

const base = (o: Partial<BriefingInput> = {}): BriefingInput => {
  const now = new Date("2026-12-18T09:00:00Z");
  return {
    lat: 51.5,
    lon: -0.12,
    label: "Test",
    plannedStart: new Date("2026-12-18T12:00:00Z"),
    heightM: 60,
    now,
    aircraft: { id: "d1", name: "Quad", massG: 900, hasCamera: true, status: "active", classMark: "UK2", specs: { limits: { max_wind_kmh: 30 } } },
    profile: { flyerId: null, operatorId: "GBR-OP-1" },
    airspace: { status: "unavailable", reason: "not connected" },
    temporary: { status: "unavailable", reason: "not connected" },
    aviationMode: "live",
    weather: { status: "ok", forecast: parseOpenMeteo(fixture, models, now) },
    weatherIntelligence: true,
    sun: sunTimes(new Date("2026-12-18T12:00:00Z"), 51.5, -0.12),
    ...o,
  };
};

describe("flight briefing", () => {
  it("never reports clear when airspace data is missing", () => {
    const b = buildBriefing(base());
    expect(b.outcome).toBe("unavailable");
    expect(b.headline).toMatch(/not yet operational/);
    expect(b.sections.find((s) => s.key === "airspace")!.status).toBe("unavailable");
    expect(b.warnings[0]).toMatch(/not checked/);
    expect(b.sources.filter((s) => s.mode === "unavailable")).toHaveLength(2);
  });
  it("separates permissions from airspace", () => {
    const keys = buildBriefing(base()).sections.map((s) => s.key);
    expect(keys).toEqual(["airspace", "temporary", "takeoff", "landowner", "operational", "regulatory", "weather"]);
  });
  it("flags height over 120 m as a restriction", () => {
    const b = buildBriefing(base({ heightM: 150 }));
    expect(b.outcome).toBe("restriction_identified");
  });
  it("flags a missing Flyer ID when required", () => {
    const ops = buildBriefing(base()).sections.find((s) => s.key === "operational")!;
    expect(ops.items.some((i) => i.title === "Flyer ID required, none recorded")).toBe(true);
    expect(ops.items.some((i) => i.title.startsWith("Operator ID") && i.status === "info")).toBe(true);
  });
  it("flags night flights", () => {
    const b = buildBriefing(base({ plannedStart: new Date("2026-12-18T19:00:00Z") }));
    expect(b.sections.find((s) => s.key === "operational")!.items.some((i) => i.title === "Planned time is at night")).toBe(true);
  });
  it("only reports no restriction with live data for both sources", () => {
    const src = { name: "X", url: "https://x", licence: "L", retrievedAt: "2026-12-18T09:00:00Z" };
    const b = buildBriefing(base({ airspace: { status: "ok", findings: [], source: src }, temporary: { status: "ok", findings: [], source: src }, profile: { flyerId: "F", operatorId: "O" } }));
    expect(b.outcome).toBe("no_restriction_identified");
    expect(b.headline).toMatch(/does not mean you are authorised/);
  });
  it("labels demo briefings", () => {
    const now = new Date("2026-12-18T09:00:00Z");
    const b = buildBriefing(
      base({
        aviationMode: "demo",
        airspace: { status: "ok", findings: [{ status: "caution", title: "SAMPLE: x", detail: "y" }], source: { name: "FlightDesk sample data", url: "/", licence: "Illustrative", retrievedAt: now.toISOString() } },
        temporary: { status: "ok", findings: [], source: { name: "FlightDesk sample data", url: "/", licence: "Illustrative", retrievedAt: now.toISOString() } },
        weather: { status: "ok", forecast: demoForecast(51.5, -0.12, now) },
      }),
    );
    expect(b.dataMode).toBe("demo");
    expect(b.headline).toMatch(/^Sample briefing/);
    expect(b.weather?.mode).toBe("demo");
  });
  it("compares weather with limits only on plans that include it", () => {
    const free = buildBriefing(base({ weatherIntelligence: false }));
    expect(free.weather?.assessment).toBeNull();
    const pro = buildBriefing(base());
    expect(pro.weather?.assessment?.status).toBe("within");
  });
});

describe("logbook CSV", () => {
  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("-1+2")).toBe("'-1+2");
    expect(csvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(csvCell(12)).toBe("12");
  });
  it("writes a BOM and CRLF rows", () => {
    const csv = logbookCsv({ flights: [], droneNames: new Map() } as never);
    expect(csv.startsWith("\uFEFF")).toBe(true);
  });
});
