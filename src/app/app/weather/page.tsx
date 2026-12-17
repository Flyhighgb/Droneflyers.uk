import Link from "next/link";
import type { Metadata } from "next";
import { CloudOff, CloudSun, Gauge, Lock, MapPin, Moon, Sunrise, Sunset, Thermometer, Umbrella, Wind } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { WeatherControls } from "@/components/weather/weather-controls";
import { PrecipChart, WindChart, type ChartHour } from "@/components/weather/weather-charts";
import { getWorkspace } from "@/lib/workspace";
import { listLocations } from "@/lib/data/locations";
import { listDroneOptions } from "@/lib/data/drones";
import { getForecast, weatherStatus } from "@/lib/providers/weather";
import { assessHour, type Assessment } from "@/lib/weather/assessment";
import { compass, confidenceFromSpread, describeWeatherCode, hourAt, type ConfidenceLevel, type Forecast, type HourlyPoint } from "@/lib/weather/types";
import { locationFromParams, type PickedLocation } from "@/lib/location";
import { hasFeature, minTierFor } from "@/lib/plans";
import { formatUkTime, middayUtc, todayUk, utcToZoned } from "@/lib/time";
import { isNightUk, sunTimes } from "@/lib/sun";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Weather" };

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
const fmt = (v: number | null | undefined, unit = "", digits = 0) => (v == null ? "–" : `${v.toFixed(digits)}${unit}`);

type DaySummary = {
  date: string;
  hours: HourlyPoint[];
  minT: number | null;
  maxT: number | null;
  maxWind: number | null;
  maxGust: number | null;
  maxPrecip: number | null;
  code: number | null;
  sunrise: string | null;
  sunset: string | null;
};

function maxOf(xs: (number | null)[]) {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.max(...v) : null;
}
function minOf(xs: (number | null)[]) {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? Math.min(...v) : null;
}

function summariseDays(f: Forecast): DaySummary[] {
  const groups = new Map<string, HourlyPoint[]>();
  for (const h of f.hours) {
    const d = utcToZoned(new Date(h.time)).date;
    groups.set(d, [...(groups.get(d) ?? []), h]);
  }
  return [...groups.entries()]
    .filter(([, hs]) => hs.length >= 12)
    .map(([date, hs]) => {
      const fromFeed = f.days.find((d) => d.date === date);
      const sun = sunTimes(middayUtc(date), f.lat, f.lon);
      return {
        date,
        hours: hs,
        minT: minOf(hs.map((h) => h.tempC)),
        maxT: maxOf(hs.map((h) => h.tempC)),
        maxWind: maxOf(hs.map((h) => h.windKmh)),
        maxGust: maxOf(hs.map((h) => h.gustKmh)),
        maxPrecip: maxOf(hs.map((h) => h.precipProb)),
        code: maxOf(hs.filter((h) => new Date(h.time).getUTCHours() >= 8 && new Date(h.time).getUTCHours() <= 17).map((h) => h.weatherCode)),
        sunrise: fromFeed?.sunrise ?? sun.sunrise?.toISOString() ?? null,
        sunset: fromFeed?.sunset ?? sun.sunset?.toISOString() ?? null,
      };
    });
}

const CONF_STYLE: Record<ConfidenceLevel, { tone: "ok" | "caution" | "danger" | "neutral"; label: string }> = {
  high: { tone: "ok", label: "High" },
  medium: { tone: "caution", label: "Medium" },
  low: { tone: "danger", label: "Low" },
  unknown: { tone: "neutral", label: "Unknown" },
};

function AssessBadge({ a }: { a: Assessment }) {
  if (a.status === "exceeds") return <Badge tone="danger">Exceeds a limit</Badge>;
  if (a.status === "within") return <Badge tone="ok">Within your limits</Badge>;
  return <Badge tone="neutral">Not assessed</Badge>;
}

export default async function WeatherPage({ searchParams }: PageProps<"/app/weather">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const [{ locations, canSave, limitNote }, drones] = await Promise.all([listLocations(ws), listDroneOptions(ws)]);
  const demo = ws.mode === "demo";
  const full = hasFeature(ws.tier, "weather_intelligence");
  const status = weatherStatus();

  const fromParams = locationFromParams(sp);
  const first = locations[0];
  const location: PickedLocation | null = fromParams ?? (first ? { lat: first.latitude, lon: first.longitude, label: first.name } : null);
  const droneId = str(sp.drone) && drones.some((d) => d.id === sp.drone) ? (sp.drone as string) : null;
  const drone = drones.find((d) => d.id === droneId) ?? null;

  const result = location ? await getForecast(location.lat, location.lon, { demo }) : null;
  const forecast = result?.ok ? result.forecast : null;
  const days = forecast ? summariseDays(forecast) : [];
  const dayParam = str(sp.day);
  const selected = days.find((d) => d.date === dayParam) ?? days.find((d) => d.date === todayUk()) ?? days[0];
  const now = forecast ? hourAt(forecast, new Date()) : null;
  const sample = forecast?.mode === "demo";

  const baseQs = (patch: Record<string, string>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string") q.set(k, v);
    for (const [k, v] of Object.entries(patch)) q.set(k, v);
    return `/app/weather?${q}`;
  };

  // Pro: hourly view for the selected day, compared with the aircraft's limits.
  const hourly =
    full && selected
      ? selected.hours.map((h) => {
          const t = new Date(h.time);
          const sun = sunTimes(middayUtc(selected.date), forecast!.lat, forecast!.lon);
          return { h, label: formatUkTime(t), night: isNightUk(t, sun), assessment: drone ? assessHour(h, drone.specs) : null, conf: confidenceFromSpread(h.modelSpreadKmh) };
        })
      : [];
  const chart: ChartHour[] = hourly.map((x) => ({ label: x.label, wind: x.h.windKmh, gust: x.h.gustKmh, precip: x.h.precipProb }));
  const windowHours = hourly.filter((x) => x.assessment?.status === "within" && x.night === false);
  const dayConfidence: ConfidenceLevel = (() => {
    const levels = hourly.filter((x) => !x.night).map((x) => x.conf);
    if (!levels.length || levels.every((l) => l === "unknown")) return "unknown";
    if (levels.includes("low")) return "low";
    if (levels.includes("medium")) return "medium";
    return "high";
  })();
  const limits = drone ? { wind: drone.specs.limits?.max_wind_kmh ?? drone.specs.manufacturer?.max_wind_kmh ?? null, gust: drone.specs.limits?.max_gust_kmh ?? drone.specs.manufacturer?.max_wind_kmh ?? null } : { wind: null, gust: null };
  const upgrade = minTierFor("weather_intelligence");

  return (
    <PageBody>
      <PageHeader
        eyebrow={demo ? <DataBadge mode="demo" /> : undefined}
        title="Weather"
        description="Forecast conditions for a place, compared with the limits you've recorded for your aircraft."
        actions={
          forecast ? (
            <DataBadge mode={sample ? "demo" : "live"} label={sample ? "Sample forecast" : `Live · ${forecast.source.name}`} />
          ) : (
            !demo && !status.configured && <DataBadge mode="offline" label="Weather not connected" />
          )
        }
      />

      <Card className="mt-6">
        <CardContent className="pt-5">
          <WeatherControls
            location={location}
            saved={locations}
            canSave={canSave}
            limitNote={limitNote}
            drones={drones.map((d) => ({ id: d.id, name: d.name }))}
            droneId={droneId}
          />
        </CardContent>
      </Card>

      {!location ? (
        <Card className="mt-4">
          <EmptyState icon={MapPin} title="Choose a location" description="Search for a UK postcode or place, use your current location, or click the map." />
        </Card>
      ) : !result?.ok ? (
        <Card className="mt-4">
          <EmptyState
            icon={CloudOff}
            title={result?.reason === "not_configured" ? "Live weather isn't connected yet" : "Weather is unavailable right now"}
            description={
              <>
                {result?.message}
                {ws.mode === "live" && (
                  <>
                    {" "}
                    <Link href="/app?sample=1" className="text-[#8fb3ff] hover:text-cyan">
                      Preview the dashboard with sample data
                    </Link>
                    .
                  </>
                )}
              </>
            }
          />
        </Card>
      ) : (
        <>
          {sample && (
            <p className="mt-4 rounded-xl border border-demo/30 bg-demo-soft px-4 py-3 text-[13px] text-demo">
              Sample forecast: these values are generated for demonstration and are not a forecast for {location.label}. Live forecasts appear once a weather provider is connected.
            </p>
          )}

          <div className="mt-4 grid gap-4 [&>*]:min-w-0 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Right now</CardTitle>
                  <CardDescription>{location.label}</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {now ? (
                  <>
                    <div className="flex items-center gap-4">
                      <CloudSun className="size-10 text-cyan" strokeWidth={1.5} />
                      <div>
                        <p className="text-[30px] font-semibold leading-none tabular-nums">{fmt(now.tempC, "°C")}</p>
                        <p className="mt-1 text-[12.5px] text-muted">{describeWeatherCode(now.weatherCode)}</p>
                      </div>
                    </div>
                    <dl className="mt-5 grid grid-cols-2 gap-2 text-[12.5px]">
                      {[
                        ["Wind", `${fmt(now.windKmh, " km/h")} ${compass(now.windDir)}`],
                        ["Gusts", fmt(now.gustKmh, " km/h")],
                        ["Rain chance", fmt(now.precipProb, "%")],
                        ["Visibility", now.visibilityM == null ? "–" : `${(now.visibilityM / 1000).toFixed(now.visibilityM < 10000 ? 1 : 0)} km`],
                        ["Cloud cover", fmt(now.cloudPct, "%")],
                        ["Rain", fmt(now.precipMm, " mm", 1)],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-lg border border-line bg-surface-2/60 px-3 py-2">
                          <dt className="text-subtle">{k}</dt>
                          <dd className="mt-0.5 font-medium tabular-nums text-ink-2">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <p className="text-[13px] text-muted">The current hour isn&apos;t in this forecast.</p>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0 lg:col-span-2">
              <CardHeader>
                <div>
                  <CardTitle>Next {days.length} days</CardTitle>
                  <CardDescription>Daily range at {location.label}. Times are UK time.</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <div className="-mx-2 overflow-x-auto">
                  <table className="w-full min-w-[560px] text-[13px]">
                    <thead>
                      <tr className="text-left text-[12px] text-subtle">
                        <th className="px-2 pb-2 font-medium">Day</th>
                        <th className="px-2 pb-2 font-medium">Conditions</th>
                        <th className="px-2 pb-2 font-medium">Temp</th>
                        <th className="px-2 pb-2 font-medium">Max wind</th>
                        <th className="px-2 pb-2 font-medium">Max gust</th>
                        <th className="px-2 pb-2 font-medium">Rain chance</th>
                        <th className="px-2 pb-2 font-medium">Daylight</th>
                      </tr>
                    </thead>
                    <tbody>
                      {days.map((d) => {
                        const isSel = d.date === selected?.date;
                        const label = new Date(`${d.date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
                        return (
                          <tr key={d.date} className={cn("border-t border-line", isSel && full && "bg-brand/[0.06]")}>
                            <td className="px-2 py-2 font-medium text-ink">
                              {full ? (
                                <Link href={baseQs({ day: d.date })} scroll={false} className="hover:text-cyan" aria-current={isSel ? "date" : undefined}>
                                  {label}
                                </Link>
                              ) : (
                                label
                              )}
                            </td>
                            <td className="px-2 py-2 text-muted">{describeWeatherCode(d.code)}</td>
                            <td className="px-2 py-2 tabular-nums">
                              {fmt(d.minT, "°")} / {fmt(d.maxT, "°")}
                            </td>
                            <td className="px-2 py-2 tabular-nums">{fmt(d.maxWind, " km/h")}</td>
                            <td className="px-2 py-2 tabular-nums">{fmt(d.maxGust, " km/h")}</td>
                            <td className="px-2 py-2 tabular-nums">{fmt(d.maxPrecip, "%")}</td>
                            <td className="px-2 py-2 tabular-nums text-muted">
                              {formatUkTime(d.sunrise)}–{formatUkTime(d.sunset)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          {full && selected ? (
            <>
              <div className="mt-4 grid gap-4 [&>*]:min-w-0 lg:grid-cols-3">
                <Card className="min-w-0 lg:col-span-2">
                  <CardHeader>
                    <div>
                      <CardTitle>
                        Hourly · {new Date(`${selected.date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
                      </CardTitle>
                      <CardDescription>Select a day in the table above to change it.</CardDescription>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <WindChart data={chart} windLimit={limits.wind} gustLimit={limits.gust} level={10} />
                    <PrecipChart data={chart} />
                  </CardContent>
                </Card>

                <div className="flex flex-col gap-4">
                  <Card>
                    <CardHeader>
                      <div>
                        <CardTitle>Your aircraft</CardTitle>
                        <CardDescription>{drone ? drone.name : "No aircraft selected"}</CardDescription>
                      </div>
                    </CardHeader>
                    <CardContent className="text-[13px]">
                      {!drone ? (
                        <p className="text-muted">Choose an aircraft above to compare each hour with its recorded limits.</p>
                      ) : windowHours.length ? (
                        <>
                          <p className="text-ink-2">
                            Daylight hours within your recorded limits: <span className="font-medium text-ok">{windowHours.length}</span>
                          </p>
                          <p className="mt-1 text-muted">{windowHours.map((x) => x.label).join(", ")}</p>
                        </>
                      ) : hourly.some((x) => x.assessment?.status === "incomplete") ? (
                        <p className="text-muted">
                          No limits are recorded for this aircraft.{" "}
                          {!demo && (
                            <Link href={`/app/drones/${drone.id}/edit`} className="text-[#8fb3ff] hover:text-cyan">
                              Add operating limits
                            </Link>
                          )}
                        </p>
                      ) : (
                        <p className="text-caution">No daylight hour on this day is within the limits recorded for this aircraft.</p>
                      )}
                      <p className="mt-3 text-[12px] leading-relaxed text-subtle">
                        Comparisons use your own limits first, then manufacturer figures you entered. FlightDesk doesn&apos;t supply default wind limits. Being within limits doesn&apos;t mean it&apos;s safe to fly: check conditions on site.
                      </p>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Gauge className="size-4 text-subtle" /> Forecast confidence
                        </CardTitle>
                        <CardDescription>How closely independent models agree on wind</CardDescription>
                      </div>
                      <Badge tone={CONF_STYLE[dayConfidence].tone}>{CONF_STYLE[dayConfidence].label}</Badge>
                    </CardHeader>
                    <CardContent className="text-[12px] leading-relaxed text-subtle">
                      {forecast!.confidenceModels && !sample ? (
                        <>Compares 10 m wind from {forecast!.confidenceModels.map((m) => m.replace(/_/g, " ")).join(" and ")}. High: within 5 km/h. Medium: within 10 km/h. Low: more than 10 km/h apart. It describes how certain the forecast is, not whether it is safe.</>
                      ) : sample ? (
                        <>Sample values. In live use this compares 10 m wind across independent forecast models.</>
                      ) : (
                        <>The model comparison wasn&apos;t available for this request.</>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>

              <Card className="mt-4">
                <CardHeader>
                  <div>
                    <CardTitle>Hour by hour</CardTitle>
                    <CardDescription>Wind at 80 m and 120 m comes from the model levels nearest those heights.</CardDescription>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="-mx-2 overflow-x-auto">
                    <table className="w-full min-w-[860px] text-[12.5px]">
                      <thead>
                        <tr className="text-left text-[11.5px] text-subtle">
                          {["Time", "Conditions", "Temp", "Wind 10 m", "Gusts", "Wind 80 m", "Wind 120 m", "Rain", "Visibility", "Confidence", drone ? "Your limits" : null]
                            .filter(Boolean)
                            .map((h) => (
                              <th key={h} className="px-2 pb-2 font-medium">
                                {h}
                              </th>
                            ))}
                        </tr>
                      </thead>
                      <tbody>
                        {hourly.map(({ h, label, night, assessment, conf }) => (
                          <tr key={h.time} className="border-t border-line tabular-nums">
                            <td className="px-2 py-1.5 font-medium text-ink">
                              {label}
                              {night && <Moon className="ml-1.5 inline size-3 text-subtle" aria-label="Night" />}
                            </td>
                            <td className="px-2 py-1.5 text-muted">{describeWeatherCode(h.weatherCode)}</td>
                            <td className="px-2 py-1.5">{fmt(h.tempC, "°C")}</td>
                            <td className="px-2 py-1.5">
                              {fmt(h.windKmh)} {compass(h.windDir)}
                            </td>
                            <td className="px-2 py-1.5">{fmt(h.gustKmh)}</td>
                            <td className="px-2 py-1.5">{fmt(h.wind80Kmh)}</td>
                            <td className="px-2 py-1.5">{fmt(h.wind120Kmh)}</td>
                            <td className="px-2 py-1.5">{fmt(h.precipProb, "%")}</td>
                            <td className="px-2 py-1.5">{h.visibilityM == null ? "–" : `${(h.visibilityM / 1000).toFixed(0)} km`}</td>
                            <td className="px-2 py-1.5">
                              <Badge tone={CONF_STYLE[conf].tone}>{CONF_STYLE[conf].label}</Badge>
                            </td>
                            {drone && <td className="px-2 py-1.5">{assessment && <AssessBadge a={assessment} />}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-[12px] text-subtle">Wind speeds in km/h. Moon icon: night under the Air Navigation Order (from 30 minutes after sunset to 30 minutes before sunrise).</p>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card className="mt-4">
              <CardContent className="flex flex-col items-start gap-4 py-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line-strong bg-surface-3 text-[#8fb3ff]">
                    <Lock className="size-4" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Hourly forecasts and aircraft limits with {upgrade.short}</p>
                    <p className="mt-1 max-w-xl text-[13px] text-muted">
                      See wind and gusts hour by hour at 10, 80 and 120 m, compare each hour with your aircraft&apos;s limits, and check how confident the forecast is.
                    </p>
                  </div>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link href="/pricing">See plans</Link>
                </Button>
              </CardContent>
            </Card>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-subtle">
            {sample ? (
              <span>Sample data generated by FlightDesk · not a forecast</span>
            ) : (
              <>
                <a href={forecast!.source.url} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
                  {forecast!.source.attribution}
                </a>
                <span>Retrieved {formatUkTime(forecast!.source.retrievedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} UK time</span>
              </>
            )}
            {selected && (
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <Sunrise className="size-3.5" /> {formatUkTime(selected.sunrise)}
                </span>
                <span className="flex items-center gap-1">
                  <Sunset className="size-3.5" /> {formatUkTime(selected.sunset)}
                </span>
              </span>
            )}
            <span className="flex items-center gap-1">
              <Thermometer className="size-3.5" /> <Wind className="size-3.5" /> <Umbrella className="size-3.5" /> Forecasts can be wrong. Always check conditions on site before flying.
            </span>
          </div>
        </>
      )}
    </PageBody>
  );
}
