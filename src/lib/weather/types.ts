/** Forecast model shared by the weather page, the flight checker and the dashboard. */
export type HourlyPoint = {
  time: string; // ISO, UTC
  tempC: number | null;
  precipProb: number | null; // %
  precipMm: number | null;
  cloudPct: number | null;
  visibilityM: number | null;
  windKmh: number | null; // 10 m
  windDir: number | null; // degrees, direction wind comes FROM
  gustKmh: number | null; // 10 m
  wind80Kmh: number | null;
  wind120Kmh: number | null;
  weatherCode: number | null; // WMO code
  /** Spread between independent models for 10 m wind speed (km/h), when available. */
  modelSpreadKmh?: number | null;
};

export type DailyPoint = { date: string; sunrise: string | null; sunset: string | null };

export type DataSource = { name: string; url: string; licence: string; attribution?: string; retrievedAt: string; mode: "live" | "demo" };

export type Forecast = {
  mode: "live" | "demo";
  lat: number;
  lon: number;
  timezone: string;
  source: DataSource;
  hours: HourlyPoint[];
  days: DailyPoint[];
  /** Models compared for the confidence indicator, if that request succeeded. */
  confidenceModels: string[] | null;
};

export type ConfidenceLevel = "high" | "medium" | "low" | "unknown";

/**
 * Agreement between independent forecast models on 10 m wind speed. This is a
 * statement about forecast certainty, not about whether it is safe to fly.
 */
export function confidenceFromSpread(spreadKmh: number | null | undefined): ConfidenceLevel {
  if (spreadKmh == null || !Number.isFinite(spreadKmh)) return "unknown";
  if (spreadKmh <= 5) return "high";
  if (spreadKmh <= 10) return "medium";
  return "low";
}

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export function compass(deg: number | null | undefined) {
  if (deg == null) return "";
  return COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

/** WMO weather interpretation codes (as used by Open-Meteo). */
export function describeWeatherCode(code: number | null | undefined): string {
  if (code == null) return "Conditions unavailable";
  if (code === 0) return "Clear sky";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code === 85 || code === 86) return "Snow showers";
  if (code >= 95) return "Thunderstorm";
  return "Mixed conditions";
}

/** Forecast hour covering `at` (the hour starting at or before it). */
export function hourAt(f: Pick<Forecast, "hours">, at: Date): HourlyPoint | null {
  const t = at.getTime();
  return f.hours.find((h) => {
    const ht = Date.parse(h.time);
    return ht <= t && t - ht < 3_600_000;
  }) ?? null;
}

/** Wind speed at the closest model level to the planned height. */
export function windAtHeight(h: HourlyPoint, heightM: number | null | undefined) {
  if (heightM == null || heightM <= 45) return { level: 10, kmh: h.windKmh };
  if (heightM <= 100) return { level: 80, kmh: h.wind80Kmh ?? h.windKmh };
  return { level: 120, kmh: h.wind120Kmh ?? h.wind80Kmh ?? h.windKmh };
}
