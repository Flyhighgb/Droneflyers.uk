import { sunTimes } from "@/lib/sun";
import type { Forecast, HourlyPoint } from "./types";

/**
 * Sample forecast for the demo workspace and previews. Values are generated
 * from a fixed pattern so the interface can be explored; they are NOT a
 * forecast for any real place and are always labelled as sample data.
 */
export function demoForecast(lat: number, lon: number, now = new Date(), days = 7): Forecast {
  const start = new Date(now);
  start.setUTCMinutes(0, 0, 0);
  start.setUTCHours(0);
  const hours: HourlyPoint[] = [];
  for (let i = 0; i < days * 24; i++) {
    const t = new Date(start.getTime() + i * 3_600_000);
    const hr = t.getUTCHours();
    const day = Math.floor(i / 24);
    const diurnal = Math.sin(((hr - 9) / 24) * 2 * Math.PI);
    const wind = Math.max(3, Math.round(14 + 7 * diurnal + 6 * Math.sin(day * 1.7) + 2 * Math.sin(i * 0.9)));
    const precipProb = Math.max(0, Math.min(100, Math.round(25 + 35 * Math.sin(day * 1.3 + hr / 8))));
    hours.push({
      time: t.toISOString(),
      tempC: Math.round((7 + 4 * diurnal + 2 * Math.cos(day)) * 10) / 10,
      precipProb,
      precipMm: precipProb > 55 ? Math.round((precipProb - 50) / 10) / 10 : 0,
      cloudPct: Math.max(5, Math.min(100, 40 + precipProb / 2)),
      visibilityM: precipProb > 60 ? 8000 : 22000,
      windKmh: wind,
      windDir: (220 + day * 25 + hr) % 360,
      gustKmh: Math.round(wind * 1.7),
      wind80Kmh: Math.round(wind * 1.35),
      wind120Kmh: Math.round(wind * 1.5),
      weatherCode: precipProb > 60 ? 61 : precipProb > 40 ? 3 : 2,
      modelSpreadKmh: Math.round(Math.abs(6 * Math.sin(i / 11 + day)) * 10) / 10,
    });
  }
  const dayList = Array.from({ length: days }, (_, d) => {
    const date = new Date(start.getTime() + d * 86_400_000).toISOString().slice(0, 10);
    const s = sunTimes(new Date(`${date}T12:00:00Z`), lat, lon);
    return { date, sunrise: s.sunrise?.toISOString() ?? null, sunset: s.sunset?.toISOString() ?? null };
  });
  return {
    mode: "demo",
    lat,
    lon,
    timezone: "Europe/London",
    source: { name: "FlightDesk sample data", url: "/app/weather", licence: "Illustrative only — not a forecast", retrievedAt: now.toISOString(), mode: "demo" },
    hours,
    days: dayList,
    confidenceModels: ["sample"],
  };
}
