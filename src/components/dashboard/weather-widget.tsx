import Link from "next/link";
import { CloudOff, CloudSun, MapPin } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { getForecast, weatherStatus } from "@/lib/providers/weather";
import { listLocations } from "@/lib/data/locations";
import { compass, describeWeatherCode, hourAt } from "@/lib/weather/types";
import { formatUkTime, middayUtc, todayUk } from "@/lib/time";
import { sunTimes } from "@/lib/sun";
import type { Workspace } from "@/lib/workspace";

const fmt = (v: number | null | undefined, unit: string) => (v == null ? "–" : `${Math.round(v)}${unit}`);

/** Dashboard weather card: sample values in demo/sample mode, live data for the first saved location when configured. */
export async function WeatherWidget({ ws, isSample }: { ws: Workspace; isSample: boolean }) {
  const demo = isSample;
  const { locations } = await listLocations(ws);
  const loc = demo ? { latitude: 53.3498, longitude: -1.8126, name: "Sample location" } : locations[0];
  const configured = weatherStatus().configured;
  const result = loc && (demo || configured) ? await getForecast(loc.latitude, loc.longitude, { demo, days: 2 }) : null;
  const f = result?.ok ? result.forecast : null;
  const now = f ? hourAt(f, new Date()) : null;
  const sun = loc ? sunTimes(middayUtc(todayUk()), loc.latitude, loc.longitude) : null;

  return (
    <Card className="h-full">
      <CardHeader>
        <div>
          <CardTitle>Weather summary</CardTitle>
          <CardDescription>{demo ? "Sample values, not a forecast" : loc ? loc.name : "Conditions for your saved location"}</CardDescription>
        </div>
        <DataBadge mode={demo ? "demo" : f ? "live" : "offline"} />
      </CardHeader>
      <CardContent>
        {f && now ? (
          <div>
            <div className="flex items-center gap-4">
              <CloudSun className="size-10 text-cyan" strokeWidth={1.5} />
              <div>
                <p className="text-[30px] font-semibold leading-none tabular-nums">{fmt(now.tempC, "°C")}</p>
                <p className="mt-1 text-[12.5px] text-muted">
                  {describeWeatherCode(now.weatherCode)}
                  {demo && " · sample"}
                </p>
              </div>
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-2 text-[12.5px]">
              {[
                ["Wind", `${fmt(now.windKmh, " km/h")} ${compass(now.windDir)}`],
                ["Gusts", fmt(now.gustKmh, " km/h")],
                ["Rain chance", fmt(now.precipProb, "%")],
                ["Visibility", now.visibilityM == null ? "–" : `${Math.round(now.visibilityM / 1000)} km`],
                ["Sunrise", formatUkTime(sun?.sunrise)],
                ["Sunset", formatUkTime(sun?.sunset)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-lg border border-line bg-surface-2/60 px-3 py-2">
                  <dt className="text-subtle">{k}</dt>
                  <dd className="mt-0.5 font-medium tabular-nums text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex items-center justify-between gap-2 text-[11.5px] text-subtle">
              <span>{demo ? "Generated sample data" : f.source.attribution}</span>
              {ws.mode === "demo" || !demo ? (
                <Link href={loc ? `/app/weather?lat=${loc.latitude}&lon=${loc.longitude}&label=${encodeURIComponent(loc.name)}` : "/app/weather"} className="text-[#8fb3ff] hover:text-cyan">
                  Full forecast
                </Link>
              ) : null}
            </div>
          </div>
        ) : !demo && configured && !loc ? (
          <EmptyState
            compact
            icon={MapPin}
            title="Save a location"
            description="Save a flying site in Weather and its current conditions will show here."
            action={
              <Button asChild size="sm" variant="secondary">
                <Link href="/app/weather">Open weather</Link>
              </Button>
            }
          />
        ) : (
          <EmptyState
            compact
            icon={CloudOff}
            title={configured ? "Weather is unavailable right now" : "Weather isn't connected yet"}
            description={configured ? "The weather service didn't respond. Try again shortly." : "Forecasts appear here once a weather provider is connected. We won't show estimated or invented conditions."}
          />
        )}
      </CardContent>
    </Card>
  );
}
