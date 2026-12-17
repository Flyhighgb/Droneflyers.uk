import type { DroneSpecs } from "@/lib/drone-specs";
import { type HourlyPoint, windAtHeight } from "./types";

/**
 * Compares a forecast hour with the limits recorded for one aircraft.
 * Uses the pilot's own limits first, then manufacturer figures the pilot
 * entered. FlightDesk never substitutes generic "safe" values: with no limit
 * recorded, the check is reported as not assessed.
 */
export type LimitSource = "your limit" | "manufacturer spec";
export type LimitCheck = {
  key: "wind" | "gust" | "temp_low" | "temp_high" | "precip";
  label: string;
  value: number | null;
  unit: string;
  limit: number | null;
  limitSource: LimitSource | null;
  status: "within" | "exceeds" | "no_limit" | "no_data";
};
export type Assessment = { status: "within" | "exceeds" | "incomplete"; checks: LimitCheck[]; headline: string };

function pick(user: number | null | undefined, mfr: number | null | undefined): [number | null, LimitSource | null] {
  if (user != null) return [user, "your limit"];
  if (mfr != null) return [mfr, "manufacturer spec"];
  return [null, null];
}

function check(
  key: LimitCheck["key"],
  label: string,
  value: number | null,
  unit: string,
  [limit, limitSource]: [number | null, LimitSource | null],
  direction: "max" | "min",
): LimitCheck {
  if (value == null) return { key, label, value, unit, limit, limitSource, status: "no_data" };
  if (limit == null) return { key, label, value, unit, limit, limitSource, status: "no_limit" };
  const exceeds = direction === "max" ? value > limit : value < limit;
  return { key, label, value, unit, limit, limitSource, status: exceeds ? "exceeds" : "within" };
}

export function assessHour(h: HourlyPoint, specs: DroneSpecs, heightM?: number | null): Assessment {
  const m = specs.manufacturer ?? {};
  const l = specs.limits ?? {};
  const wind = windAtHeight(h, heightM);
  const checks: LimitCheck[] = [
    check("wind", `Wind at ${wind.level} m`, wind.kmh, "km/h", pick(l.max_wind_kmh, m.max_wind_kmh), "max"),
    check("gust", "Gusts", h.gustKmh, "km/h", pick(l.max_gust_kmh, m.max_wind_kmh), "max"),
    check("temp_low", "Temperature (minimum)", h.tempC, "°C", pick(l.min_temp_c, m.min_temp_c), "min"),
    check("temp_high", "Temperature (maximum)", h.tempC, "°C", pick(null, m.max_temp_c), "max"),
    check("precip", "Chance of precipitation", h.precipProb, "%", pick(l.max_precip_prob, null), "max"),
  ];
  const exceeded = checks.filter((c) => c.status === "exceeds");
  const assessed = checks.filter((c) => c.status === "within" || c.status === "exceeds");
  if (exceeded.length)
    return { status: "exceeds", checks, headline: `Forecast exceeds ${exceeded.length === 1 ? "a limit" : `${exceeded.length} limits`} recorded for this aircraft: ${exceeded.map((c) => c.label.toLowerCase()).join(", ")}.` };
  if (!assessed.length)
    return { status: "incomplete", checks, headline: "No operating limits are recorded for this aircraft, so the forecast can't be compared. Add your limits or the manufacturer's figures on the drone profile." };
  const missing = checks.filter((c) => c.status === "no_limit").length;
  return {
    status: "within",
    checks,
    headline: `Forecast is within the ${assessed.length} limit${assessed.length === 1 ? "" : "s"} recorded for this aircraft${missing ? ` (${missing} not set)` : ""}. This is not a judgement that conditions are safe: you decide on the day.`,
  };
}

/** Assess every hour, for timelines. */
export function assessHours(hours: HourlyPoint[], specs: DroneSpecs, heightM?: number | null) {
  return hours.map((h) => ({ time: h.time, status: assessHour(h, specs, heightM).status }));
}
