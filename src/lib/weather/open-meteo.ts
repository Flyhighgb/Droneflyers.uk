import type { DailyPoint, Forecast, HourlyPoint } from "./types";

/**
 * Open-Meteo forecast API. Free endpoint is for non-commercial use; with an
 * API key the commercial endpoint (customer-api.open-meteo.com) is used.
 * Data licence: CC BY 4.0 — attribution is shown wherever data appears.
 */
export const OPEN_METEO = {
  name: "Open-Meteo",
  url: "https://open-meteo.com",
  licence: "CC BY 4.0",
  attribution: "Weather data by Open-Meteo.com (CC BY 4.0)",
};

export const HOURLY_VARS = [
  "temperature_2m",
  "precipitation_probability",
  "precipitation",
  "cloud_cover",
  "visibility",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "wind_speed_80m",
  "wind_speed_120m",
  "weather_code",
] as const;

export const CONFIDENCE_MODELS = ["ukmo_seamless", "ecmwf_ifs025"] as const;

export function openMeteoUrls(lat: number, lon: number, days: number, apiKey?: string, baseOverride?: string) {
  const base = baseOverride ?? (apiKey ? "https://customer-api.open-meteo.com/v1/forecast" : "https://api.open-meteo.com/v1/forecast");
  const common = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    timezone: "auto",
    timeformat: "unixtime",
    wind_speed_unit: "kmh",
    forecast_days: String(days),
  });
  if (apiKey) common.set("apikey", apiKey);
  const main = new URLSearchParams(common);
  main.set("hourly", HOURLY_VARS.join(","));
  main.set("daily", "sunrise,sunset");
  const models = new URLSearchParams(common);
  models.set("hourly", "wind_speed_10m");
  models.set("models", CONFIDENCE_MODELS.join(","));
  return { main: `${base}?${main}`, models: `${base}?${models}` };
}

type Series = Record<string, (number | null)[] | undefined>;
export type OpenMeteoResponse = {
  latitude: number;
  longitude: number;
  timezone?: string;
  utc_offset_seconds?: number;
  hourly?: { time: number[] } & Series;
  daily?: { time: number[]; sunrise?: (number | null)[]; sunset?: (number | null)[] };
  error?: boolean;
  reason?: string;
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const iso = (unix: number | null | undefined) => (typeof unix === "number" ? new Date(unix * 1000).toISOString() : null);

export function parseOpenMeteo(main: OpenMeteoResponse, models: OpenMeteoResponse | null, retrievedAt: Date): Forecast {
  if (main.error || !main.hourly?.time) throw new Error(main.reason ?? "Unexpected Open-Meteo response");
  const h = main.hourly;
  const at = (k: string, i: number) => num(h[k]?.[i]);

  // Model spread: max - min of the per-model wind speeds at the same timestamp.
  const spreadByTime = new Map<number, number>();
  let confidenceModels: string[] | null = null;
  if (models?.hourly?.time && !models.error) {
    const keys = CONFIDENCE_MODELS.map((m) => `wind_speed_10m_${m}`).filter((k) => Array.isArray(models.hourly![k]));
    if (keys.length >= 2) {
      confidenceModels = keys.map((k) => k.replace("wind_speed_10m_", ""));
      models.hourly.time.forEach((t, i) => {
        const vals = keys.map((k) => num(models.hourly![k]![i])).filter((v): v is number => v != null);
        if (vals.length >= 2) spreadByTime.set(t, Math.round((Math.max(...vals) - Math.min(...vals)) * 10) / 10);
      });
    }
  }

  const hours: HourlyPoint[] = h.time.map((t, i) => ({
    time: iso(t)!,
    tempC: at("temperature_2m", i),
    precipProb: at("precipitation_probability", i),
    precipMm: at("precipitation", i),
    cloudPct: at("cloud_cover", i),
    visibilityM: at("visibility", i),
    windKmh: at("wind_speed_10m", i),
    windDir: at("wind_direction_10m", i),
    gustKmh: at("wind_gusts_10m", i),
    wind80Kmh: at("wind_speed_80m", i),
    wind120Kmh: at("wind_speed_120m", i),
    weatherCode: at("weather_code", i),
    modelSpreadKmh: confidenceModels ? (spreadByTime.get(t) ?? null) : undefined,
  }));

  const days: DailyPoint[] = (main.daily?.time ?? []).map((t, i) => ({
    date: new Date((t + (main.utc_offset_seconds ?? 0)) * 1000).toISOString().slice(0, 10),
    sunrise: iso(main.daily?.sunrise?.[i]),
    sunset: iso(main.daily?.sunset?.[i]),
  }));

  return {
    mode: "live",
    lat: main.latitude,
    lon: main.longitude,
    timezone: main.timezone ?? "Europe/London",
    source: { ...OPEN_METEO, retrievedAt: retrievedAt.toISOString(), mode: "live" },
    hours,
    days,
    confidenceModels,
  };
}
