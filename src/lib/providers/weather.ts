import "server-only";
import { demoForecast } from "@/lib/weather/demo";
import { openMeteoUrls, parseOpenMeteo, type OpenMeteoResponse } from "@/lib/weather/open-meteo";
import type { Forecast } from "@/lib/weather/types";

/**
 * Weather provider selection.
 *   WEATHER_PROVIDER=open-meteo   enable live forecasts
 *   OPEN_METEO_API_KEY=...        use the commercial endpoint (required for a paid product)
 * When not configured, live workspaces see "not connected"; the demo
 * workspace sees a clearly labelled sample forecast.
 */
export type WeatherStatus = { configured: boolean; provider: string | null; commercial: boolean };

export function weatherStatus(): WeatherStatus {
  const p = process.env.WEATHER_PROVIDER;
  if (p === "open-meteo") return { configured: true, provider: "Open-Meteo", commercial: Boolean(process.env.OPEN_METEO_API_KEY) };
  return { configured: false, provider: null, commercial: false };
}

export type ForecastResult = { ok: true; forecast: Forecast } | { ok: false; reason: "not_configured" | "unavailable"; message: string };

/** Cached for 15 minutes; the response's Date header gives the true retrieval time. */
async function getJson(url: string): Promise<{ body: OpenMeteoResponse; retrievedAt: Date }> {
  // A self-hosted Open-Meteo reading remote open data can take several seconds
  // for a place nobody has asked about yet, so it gets a longer timeout.
  const res = await fetch(url, { next: { revalidate: 900 }, signal: AbortSignal.timeout(process.env.OPEN_METEO_URL ? 25_000 : 8_000) });
  const body = (await res.json().catch(() => null)) as OpenMeteoResponse | null;
  if (!res.ok || !body) throw new Error(body?.reason ?? `Open-Meteo ${res.status}`);
  const date = Date.parse(res.headers.get("date") ?? "");
  return { body, retrievedAt: Number.isFinite(date) ? new Date(date) : new Date() };
}

export async function getForecast(lat: number, lon: number, opts: { demo?: boolean; days?: number } = {}): Promise<ForecastResult> {
  const days = Math.min(Math.max(opts.days ?? 7, 1), 14);
  if (opts.demo) return { ok: true, forecast: demoForecast(lat, lon, new Date(), days) };
  const status = weatherStatus();
  if (!status.configured)
    return { ok: false, reason: "not_configured", message: "Live weather isn't connected yet. FlightDesk won't show estimated or invented conditions." };
  // OPEN_METEO_URL overrides the endpoint (self-hosted Open-Meteo, or a test server).
  const urls = openMeteoUrls(lat, lon, days, process.env.OPEN_METEO_API_KEY || undefined, process.env.OPEN_METEO_URL || undefined);
  try {
    const [main, models] = await Promise.all([getJson(urls.main), getJson(urls.models).catch(() => null)]);
    return { ok: true, forecast: parseOpenMeteo(main.body, models?.body ?? null, main.retrievedAt) };
  } catch (e) {
    console.error("[weather] forecast failed", e instanceof Error ? e.message : e);
    return { ok: false, reason: "unavailable", message: "The weather service didn't respond. Try again shortly; no forecast is shown rather than an out-of-date one." };
  }
}
