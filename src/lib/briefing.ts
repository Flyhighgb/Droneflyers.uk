/**
 * Builds a flight briefing from the data available. Pure: all inputs are
 * passed in, so it is unit-tested and the result can be stored as-is.
 *
 * Rules that this file enforces:
 *  - "No identified restriction in the available data" is only possible when
 *    both airspace and temporary-restriction data came from a live source.
 *  - Missing data is reported as unavailable, never as clear.
 *  - Nothing here says a flight is legal or authorised.
 */
import type { AviationLookup } from "@/lib/providers/aviation";
import { idRequirements } from "@/lib/drone-specs";
import { assessHour, type Assessment } from "@/lib/weather/assessment";
import { compass, describeWeatherCode, type Forecast, hourAt } from "@/lib/weather/types";
import type { DroneSpecs } from "@/lib/drone-specs";
import { isNightUk, type SunTimes } from "@/lib/sun";
import { formatUkTime } from "@/lib/time";

export type ItemStatus = "clear" | "caution" | "restriction" | "unavailable" | "manual" | "info";
export type CheckOutcome = "no_restriction_identified" | "caution" | "restriction_identified" | "unavailable";
export type BriefingItem = { status: ItemStatus; title: string; detail: string; link?: { label: string; href: string } };
export type SectionKey = "airspace" | "temporary" | "takeoff" | "landowner" | "operational" | "regulatory" | "weather";
export type BriefingSection = { key: SectionKey; title: string; status: ItemStatus; items: BriefingItem[] };
export type SourceRecord = { name: string; url: string; licence: string; retrievedAt: string | null; mode: "live" | "demo" | "unavailable" | "calculated" };
export type WeatherSnapshot = {
  time: string;
  conditions: string;
  tempC: number | null;
  windKmh: number | null;
  windDir: string;
  gustKmh: number | null;
  precipProb: number | null;
  visibilityM: number | null;
  assessment: Assessment | null;
  mode: "live" | "demo";
} | null;

export type BriefingInput = {
  lat: number;
  lon: number;
  label: string;
  plannedStart: Date;
  heightM: number;
  now: Date;
  aircraft: { id: string; name: string; massG: number | null; hasCamera: boolean; status: string; classMark: string | null; specs: DroneSpecs } | null;
  profile: { flyerId: string | null; operatorId: string | null };
  airspace: AviationLookup;
  temporary: AviationLookup;
  aviationMode: "live" | "demo";
  weather: { status: "ok"; forecast: Forecast } | { status: "unavailable"; reason: string };
  weatherIntelligence: boolean;
  sun: SunTimes;
};

export type Briefing = {
  version: 1;
  outcome: CheckOutcome;
  dataMode: "live" | "demo";
  headline: string;
  sections: BriefingSection[];
  warnings: string[];
  sources: SourceRecord[];
  weather: WeatherSnapshot;
  aircraft: { id: string; name: string } | null;
};

export const OPEN_CATEGORY_MAX_HEIGHT_M = 120;

export const OUTCOME_COPY: Record<CheckOutcome, string> = {
  no_restriction_identified: "No identified restriction in the available data",
  caution: "Caution: further checks or permission may be required",
  restriction_identified: "Restriction identified",
  unavailable: "Live checks unavailable",
};

export const REFERENCE_LINKS = {
  ais: { label: "NATS Aeronautical Information Service", href: "https://nats-uk.ead-it.com/" },
  droneCode: { label: "CAA Drone and Model Aircraft Code", href: "https://register-drones.caa.co.uk/drone-code" },
  caaRegister: { label: "CAA drone registration (Flyer ID and Operator ID)", href: "https://register-drones.caa.co.uk/" },
};

const RANK: Record<ItemStatus, number> = { restriction: 5, unavailable: 4, caution: 3, manual: 2, info: 1, clear: 0 };
function worst(items: BriefingItem[]): ItemStatus {
  return items.reduce<ItemStatus>((w, i) => (RANK[i.status] > RANK[w] ? i.status : w), "clear");
}
function section(key: SectionKey, title: string, items: BriefingItem[]): BriefingSection {
  return { key, title, items, status: worst(items) };
}

function fromLookup(l: AviationLookup, emptyTitle: string): BriefingItem[] {
  if (l.status === "unavailable") return [{ status: "unavailable", title: "Not checked: data not connected", detail: l.reason, link: REFERENCE_LINKS.ais }];
  if (!l.findings.length) return [{ status: "clear", title: emptyTitle, detail: `Based on ${l.source.name}, updated ${formatUkTime(l.source.retrievedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} UK time. Data can be incomplete: confirm with official sources.` }];
  return l.findings.map((f) => ({ status: f.status, title: f.title, detail: f.detail }));
}

export function buildBriefing(input: BriefingInput): Briefing {
  const warnings: string[] = [];
  const demo = input.aviationMode === "demo";

  const airspace = section("airspace", "Airspace and Flight Restriction Zones", fromLookup(input.airspace, "No airspace or Flight Restriction Zone found in the available data"));
  const temporary = section("temporary", "Temporary restrictions and NOTAMs", fromLookup(input.temporary, "No temporary restriction found in the available data"));

  const takeoff = section("takeoff", "Take-off and landing site", [
    {
      status: "manual",
      title: "Check site rules and local byelaws",
      detail: "Many parks, nature reserves and public spaces restrict drone take-off and landing. FlightDesk doesn't hold this data: check with the site or local authority.",
    },
  ]);
  const landowner = section("landowner", "Landowner permission", [
    { status: "manual", title: "Permission needed to take off and land", detail: "You need the landowner's permission to take off from or land on their property. Record it with your flight." },
  ]);

  // Operational requirements
  const ops: BriefingItem[] = [];
  if (input.heightM > OPEN_CATEGORY_MAX_HEIGHT_M)
    ops.push({
      status: "restriction",
      title: `Planned height ${input.heightM} m is above ${OPEN_CATEGORY_MAX_HEIGHT_M} m`,
      detail: `The Open Category limit is ${OPEN_CATEGORY_MAX_HEIGHT_M} m from the closest point of the earth's surface. Flying higher needs an operational authorisation from the CAA.`,
      link: REFERENCE_LINKS.droneCode,
    });
  else ops.push({ status: "info", title: `Planned height ${input.heightM} m`, detail: `Within the ${OPEN_CATEGORY_MAX_HEIGHT_M} m Open Category height limit. Airspace above or nearby may still have lower limits.` });

  if (!input.aircraft) {
    ops.push({ status: "manual", title: "No aircraft selected", detail: "Select an aircraft to check registration requirements and compare the weather with its limits." });
  } else {
    const req = idRequirements(input.aircraft.massG, input.aircraft.hasCamera);
    if (!req) ops.push({ status: "manual", title: "Take-off mass not recorded", detail: "Add the take-off mass on the drone profile so FlightDesk can show which IDs you need.", link: REFERENCE_LINKS.caaRegister });
    else {
      const idItem = (kind: "Flyer ID" | "Operator ID", need: string, have: string | null): BriefingItem =>
        need === "Required" && !have
          ? { status: "caution", title: `${kind} required, none recorded`, detail: `For this aircraft ${kind === "Operator ID" ? "an" : "a"} ${kind} is required. Add it in Settings once you have it.`, link: REFERENCE_LINKS.caaRegister }
          : { status: "info", title: `${kind}: ${need.toLowerCase()}`, detail: have ? `Recorded on your profile.` : `Not recorded on your profile.` };
      ops.push(idItem("Flyer ID", req.flyerId, input.profile.flyerId), idItem("Operator ID", req.operatorId, input.profile.operatorId));
    }
    if (input.aircraft.status === "maintenance")
      ops.push({ status: "caution", title: "Aircraft is marked as in maintenance", detail: "Confirm it's serviceable before flying." });
  }

  const night = isNightUk(input.plannedStart, input.sun);
  if (night === true)
    ops.push({
      status: "caution",
      title: "Planned time is at night",
      detail: `Night runs from 30 minutes after sunset (${formatUkTime(input.sun.sunset)}) to 30 minutes before sunrise. When flying at night your drone must have a green flashing light switched on.`,
      link: REFERENCE_LINKS.droneCode,
    });
  else if (night === false)
    ops.push({ status: "info", title: "Daylight", detail: `Sunrise ${formatUkTime(input.sun.sunrise)}, sunset ${formatUkTime(input.sun.sunset)} (UK time, calculated for this location).` });

  if (input.plannedStart.getTime() < input.now.getTime() - 60 * 60_000) warnings.push("The planned time is in the past. Temporary restrictions and the weather may differ from what applied then.");
  if (input.plannedStart.getTime() > input.now.getTime() + 16 * 86_400_000) warnings.push("The planned time is more than two weeks away. Repeat this check closer to the flight.");

  const operational = section("operational", "Operational requirements", ops);
  const regulatory = section("regulatory", "Regulatory permissions", [
    {
      status: "manual",
      title: "Category and permissions",
      detail: "This briefing assumes the Open Category. Check which subcategory applies to your aircraft and how far you must stay from people, and whether your operation needs an operational authorisation.",
      link: REFERENCE_LINKS.droneCode,
    },
  ]);

  // Weather
  let weather: WeatherSnapshot = null;
  const wxItems: BriefingItem[] = [];
  if (input.weather.status === "unavailable") wxItems.push({ status: "unavailable", title: "Weather not available", detail: input.weather.reason });
  else {
    const f = input.weather.forecast;
    const h = hourAt(f, input.plannedStart);
    if (!h) wxItems.push({ status: "unavailable", title: "Outside the forecast range", detail: "The planned time isn't covered by the forecast yet. Check again closer to the flight." });
    else {
      const assessment = input.aircraft && input.weatherIntelligence ? assessHour(h, input.aircraft.specs, input.heightM) : null;
      weather = {
        time: h.time,
        conditions: describeWeatherCode(h.weatherCode),
        tempC: h.tempC,
        windKmh: h.windKmh,
        windDir: compass(h.windDir),
        gustKmh: h.gustKmh,
        precipProb: h.precipProb,
        visibilityM: h.visibilityM,
        assessment,
        mode: f.mode,
      };
      const prefix = f.mode === "demo" ? "SAMPLE: " : "";
      wxItems.push({
        status: "info",
        title: `${prefix}${describeWeatherCode(h.weatherCode)}, ${h.tempC == null ? "–" : Math.round(h.tempC * 10) / 10}°C`,
        detail: `Wind ${h.windKmh == null ? "–" : Math.round(h.windKmh)} km/h ${compass(h.windDir)}, gusts ${h.gustKmh == null ? "–" : Math.round(h.gustKmh)} km/h, ${h.precipProb ?? "–"}% chance of precipitation.`,
      });
      if (assessment)
        wxItems.push({
          status: assessment.status === "exceeds" ? "caution" : assessment.status === "within" ? "info" : "manual",
          title: assessment.status === "exceeds" ? "Forecast exceeds your aircraft's recorded limits" : assessment.status === "within" ? "Forecast within your aircraft's recorded limits" : "No limits recorded for this aircraft",
          detail: assessment.headline,
        });
      else if (input.aircraft && !input.weatherIntelligence)
        wxItems.push({ status: "info", title: "Aircraft limit comparison", detail: "Comparing the forecast with your aircraft's limits is part of FlightDesk Pro." });
    }
  }
  const weatherSection = section("weather", "Weather", wxItems);

  const sections = [airspace, temporary, takeoff, landowner, operational, regulatory, weatherSection];

  // Overall outcome
  const liveAviation = input.airspace.status === "ok" && input.temporary.status === "ok";
  let outcome: CheckOutcome;
  if (sections.some((s) => s.status === "restriction")) outcome = "restriction_identified";
  else if (!liveAviation) outcome = "unavailable";
  else if (airspace.status === "caution" || temporary.status === "caution" || operational.status === "caution" || weatherSection.status === "caution") outcome = "caution";
  else outcome = "no_restriction_identified";

  const headline = demo
    ? "Sample briefing: every airspace and restriction result here is illustrative and not about this location."
    : outcome === "unavailable"
      ? "Live airspace and NOTAM checks are not yet operational, so this briefing can't tell you whether this location is restricted. Check official sources before flying."
      : outcome === "restriction_identified"
        ? "A restriction was identified. Review the details below before planning this flight."
        : outcome === "caution"
          ? "Some items need further checks or permission. Review the details below."
          : "No restriction was identified in the available data. That does not mean you are authorised to fly: check the items below and conditions on site.";

  if (outcome === "unavailable" && !demo) warnings.unshift("Airspace, Flight Restriction Zones and NOTAMs were not checked.");

  const sources: SourceRecord[] = [];
  for (const [l, name] of [
    [input.airspace, "Airspace data"],
    [input.temporary, "NOTAM / temporary restrictions"],
  ] as const) {
    sources.push(
      l.status === "ok"
        ? { name: l.source.name, url: l.source.url, licence: l.source.licence, retrievedAt: l.source.retrievedAt, mode: input.aviationMode }
        : { name: `${name}: not connected`, url: REFERENCE_LINKS.ais.href, licence: "–", retrievedAt: null, mode: "unavailable" },
    );
  }
  if (input.weather.status === "ok") {
    const s = input.weather.forecast.source;
    sources.push({ name: s.attribution ?? s.name, url: s.url, licence: s.licence, retrievedAt: s.retrievedAt, mode: s.mode });
  } else sources.push({ name: "Weather: not connected", url: "", licence: "–", retrievedAt: null, mode: "unavailable" });
  sources.push({ name: "Sunrise and sunset (solar position calculation)", url: "", licence: "Calculated by FlightDesk", retrievedAt: input.now.toISOString(), mode: "calculated" });

  return {
    version: 1,
    outcome,
    dataMode: demo || input.weather.status === "ok" && input.weather.forecast.mode === "demo" ? "demo" : "live",
    headline,
    sections,
    warnings,
    sources,
    weather,
    aircraft: input.aircraft ? { id: input.aircraft.id, name: input.aircraft.name } : null,
  };
}

export const OUTCOME_TONE = { no_restriction_identified: "ok", caution: "caution", restriction_identified: "danger", unavailable: "neutral" } as const;
