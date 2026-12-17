import Link from "next/link";
import type { Metadata } from "next";
import {
  AlertTriangle,
  ArrowRight,
  BatteryCharging,
  BellOff,
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Clock,
  CloudOff,
  CloudSun,
  FlaskConical,
  MapPinned,
  Plane,
  Timer,
  Wrench,
} from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataBadge } from "@/components/ui/data-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FormMessage } from "@/components/ui/form-message";
import { PageBody, PageHeader } from "@/components/app/page-header";
import { FlightsOverTimeChart, HoursByMonthChart } from "@/components/dashboard/charts";
import { DashboardCustomiser, type WidgetId } from "@/components/dashboard/dashboard-layout";
import { QuickCheckForm } from "@/components/dashboard/quick-check";
import { getWorkspace } from "@/lib/workspace";
import { activityByDrone, flightsByWeek, getDashboardData, hoursByMonth, totals } from "@/lib/data/dashboard";
import { getPlan } from "@/lib/plans";
import { cn, formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

function greeting(now = new Date()) {
  const h = Number(now.toLocaleString("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }));
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function Widget({ id, hidden, className, children }: { id: WidgetId; hidden: WidgetId[]; className?: string; children: React.ReactNode }) {
  return (
    <div data-widget={id} hidden={hidden.includes(id)} className={cn("min-w-0", className)}>
      {children}
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub }: { icon: typeof Clock; label: string; value: string; sub?: string }) {
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 text-[12.5px] text-muted">
        <Icon className="size-4 text-subtle" strokeWidth={1.75} /> {label}
      </p>
      <p className="mt-3 text-[28px] font-semibold leading-none tracking-[-0.02em] tabular-nums">{value}</p>
      {sub && <p className="mt-2 text-[12px] text-subtle">{sub}</p>}
    </Card>
  );
}

const CONDITION_TONE = { excellent: "ok", good: "ok", fair: "caution", poor: "danger", retired: "neutral" } as const;

export default async function DashboardPage({ searchParams }: PageProps<"/app">) {
  const sp = await searchParams;
  const ws = await getWorkspace();
  const sample = ws.mode === "live" && sp.sample === "1";
  const data = await getDashboardData(ws, { sample });
  const isSample = data.mode === "demo";
  const hidden = (((ws.profile?.dashboard_prefs as { hidden?: WidgetId[] } | null)?.hidden ?? []) as WidgetId[]).filter(Boolean);

  const t = totals(data.flights);
  const weekly = flightsByWeek(data.flights);
  const monthly = hoursByMonth(data.flights);
  const byDrone = activityByDrone(data);
  const droneName = (id: string | null) => data.drones.find((d) => d.id === id)?.name ?? "No aircraft";
  const recent = [...data.flights].reverse().slice(0, 5);
  const isNew = !isSample && data.flights.length === 0 && data.drones.length === 0;
  const plan = getPlan(ws.tier);
  const today = new Date();
  const maxMinutes = Math.max(1, ...byDrone.map((d) => d.minutes));

  return (
    <PageBody>
      <PageHeader
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{plan.name}</Badge>
            {isSample && <DataBadge mode="demo" />}
          </div>
        }
        title={`${greeting()}, ${ws.user.name.split(" ")[0]}`}
        description={today.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" })}
        actions={
          <>
            {sample && (
              <Button asChild variant="ghost" size="sm">
                <Link href="/app">Hide sample data</Link>
              </Button>
            )}
            <DashboardCustomiser initialHidden={hidden} persist={ws.mode === "live" ? "server" : "local"} />
            <Button asChild size="sm">
              <Link href="/app/flight-checker">
                <MapPinned /> New flight check
              </Link>
            </Button>
          </>
        }
      />

      {sp.welcome && !isSample && (
        <FormMessage tone="success" className="mt-6">
          Welcome to FlightDesk. Your free account is ready.
        </FormMessage>
      )}
      {sp.password === "updated" && (
        <FormMessage tone="success" className="mt-6">
          Your password has been updated.
        </FormMessage>
      )}
      {data.error && (
        <FormMessage tone="error" className="mt-6">
          {data.error}
        </FormMessage>
      )}
      {sample && (
        <FormMessage tone="info" className="mt-6">
          You&apos;re previewing the dashboard with sample data. None of it is yours and none of it is saved.
        </FormMessage>
      )}

      {isNew && (
        <Card className="relative mt-6 overflow-hidden">
          <div className="absolute inset-0 bg-hero-glow opacity-70" aria-hidden />
          <div className="relative grid gap-6 p-6 md:grid-cols-[1.2fr_1fr] md:p-8">
            <div>
              <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#8fb3ff]">Get set up</p>
              <h2 className="mt-2 text-[20px] font-semibold tracking-tight">Your dashboard fills up as you fly.</h2>
              <p className="mt-2 max-w-md text-[14px] leading-relaxed text-muted">
                Add your profile details now. Drone registration, the logbook and the flight checker arrive in the next release, and your charts and reminders will appear here automatically.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link href="/app/settings">Complete your profile</Link>
                </Button>
                <Button asChild size="sm" variant="secondary">
                  <Link href="/app?sample=1">
                    <FlaskConical /> Preview with sample data
                  </Link>
                </Button>
              </div>
            </div>
            <ol className="space-y-2.5 text-[13.5px]">
              {[
                { done: true, t: "Create your account" },
                { done: Boolean(ws.profile?.flyer_id), t: "Add your Flyer ID and Operator ID" },
                { done: false, t: "Register your first drone" },
                { done: false, t: "Log your first flight" },
              ].map((s, i) => (
                <li key={s.t} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5">
                  {s.done ? <CheckCircle2 className="size-4 text-ok" /> : <span className="flex size-4 items-center justify-center rounded-full border border-line-strong text-[10px] text-subtle">{i + 1}</span>}
                  <span className={cn(s.done ? "text-muted line-through decoration-white/20" : "text-ink-2")}>{s.t}</span>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      )}

      {/* Key figures */}
      <Widget id="stats" hidden={hidden} className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <Stat icon={Timer} label="Total flight time" value={formatDuration(t.minutes)} sub="Last 12 months" />
        <Stat icon={BookOpen} label="Flights logged" value={String(t.flights)} sub={t.flights ? `Average ${formatDuration(t.average)}` : "No flights yet"} />
        <Stat icon={Plane} label="Registered drones" value={String(data.drones.length)} sub={plan.limits.drones ? `${plan.limits.drones} allowed on ${plan.short}` : "Unlimited on your plan"} />
        <Stat icon={CalendarRange} label="Upcoming missions" value={String(data.missions.length)} sub={data.missions[0]?.scheduled_start ? `Next ${formatDistanceToNowStrict(new Date(data.missions[0].scheduled_start), { addSuffix: true })}` : "None scheduled"} />
      </Widget>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {/* Quick flight check */}
        <Widget id="quick-check" hidden={hidden} className="xl:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <div>
                <CardTitle>Quick flight check</CardTitle>
                <CardDescription>Airspace, temporary restrictions and weather for a place and time.</CardDescription>
              </div>
              <DataBadge mode="offline" label="Live data not connected" />
            </CardHeader>
            <CardContent>
              <QuickCheckForm drones={data.drones.map((d) => ({ id: d.id, name: d.name }))} />
            </CardContent>
          </Card>
        </Widget>

        {/* Weather */}
        <Widget id="weather" hidden={hidden}>
          <Card className="h-full">
            <CardHeader>
              <div>
                <CardTitle>Weather summary</CardTitle>
                <CardDescription>{isSample ? "Sample values, not a forecast" : "Conditions for your saved location"}</CardDescription>
              </div>
              <DataBadge mode={isSample ? "demo" : "offline"} />
            </CardHeader>
            <CardContent>
              {isSample ? (
                <div>
                  <div className="flex items-center gap-4">
                    <CloudSun className="size-10 text-cyan" strokeWidth={1.5} />
                    <div>
                      <p className="text-[30px] font-semibold leading-none tabular-nums">9°C</p>
                      <p className="mt-1 text-[12.5px] text-muted">Partly cloudy · sample</p>
                    </div>
                  </div>
                  <dl className="mt-5 grid grid-cols-2 gap-2 text-[12.5px]">
                    {[
                      ["Wind", "14 km/h SW"],
                      ["Gusts", "26 km/h"],
                      ["Rain chance", "10%"],
                      ["Visibility", "18 km"],
                      ["Sunrise", "08:04"],
                      ["Sunset", "15:53"],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-lg border border-line bg-surface-2/60 px-3 py-2">
                        <dt className="text-subtle">{k}</dt>
                        <dd className="mt-0.5 font-medium tabular-nums text-ink-2">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <EmptyState
                  compact
                  icon={CloudOff}
                  title="Weather isn't connected yet"
                  description="Forecasts appear here once a licensed weather provider is connected. We won't show estimated or invented conditions."
                />
              )}
            </CardContent>
          </Card>
        </Widget>
      </div>

      {/* Charts */}
      <Widget id="activity" hidden={hidden} className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Flights over time</CardTitle>
              <CardDescription>Flights per week, last 12 weeks</CardDescription>
            </div>
            {isSample && <DataBadge mode="demo" />}
          </CardHeader>
          <CardContent>
            {data.flights.length ? (
              <FlightsOverTimeChart data={weekly} />
            ) : (
              <EmptyState compact icon={BookOpen} title="No flights logged yet" description="Once you log flights, you'll see how often you fly each week." />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Flight hours by month</CardTitle>
              <CardDescription>Hours flown, last 6 months</CardDescription>
            </div>
            {isSample && <DataBadge mode="demo" />}
          </CardHeader>
          <CardContent>
            {data.flights.length ? (
              <HoursByMonthChart data={monthly} />
            ) : (
              <EmptyState compact icon={Clock} title="No flight hours yet" description="Your monthly hours build up automatically from your logbook." />
            )}
          </CardContent>
        </Card>
      </Widget>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* Upcoming missions */}
        <Widget id="missions" hidden={hidden}>
          <Card className="h-full">
            <CardHeader>
              <div>
                <CardTitle>Upcoming missions</CardTitle>
                <CardDescription>Next scheduled operations</CardDescription>
              </div>
              <Link href="/app/missions" className="text-[12.5px] text-[#8fb3ff] hover:text-cyan">
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {data.missions.length ? (
                <ul className="space-y-2">
                  {data.missions.map((m) => {
                    const d = m.scheduled_start ? new Date(m.scheduled_start) : null;
                    return (
                      <li key={m.id} className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-3">
                        <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-line bg-surface py-1">
                          <span className="text-[10px] uppercase text-subtle">{d?.toLocaleDateString("en-GB", { month: "short" })}</span>
                          <span className="text-[16px] font-semibold leading-tight tabular-nums">{d?.getDate()}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-medium">{m.name}</p>
                          <p className="truncate text-[12px] text-muted">
                            {d?.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · {m.location_label ?? "No location"} · {droneName(m.drone_id)}
                          </p>
                        </div>
                        <Badge tone={m.status === "planned" ? "brand" : "neutral"}>{m.status === "planned" ? "Planned" : "Draft"}</Badge>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState compact icon={CalendarRange} title="No upcoming missions" description="Planned missions appear here with their date, site and aircraft." />
              )}
            </CardContent>
          </Card>
        </Widget>

        {/* Recent flights */}
        <Widget id="recent" hidden={hidden}>
          <Card className="h-full">
            <CardHeader>
              <div>
                <CardTitle>Recent flights</CardTitle>
                <CardDescription>Latest logbook entries</CardDescription>
              </div>
              <Link href="/app/logbook" className="text-[12.5px] text-[#8fb3ff] hover:text-cyan">
                Logbook
              </Link>
            </CardHeader>
            <CardContent>
              {recent.length ? (
                <ul className="divide-y divide-line">
                  {recent.map((f) => (
                    <li key={f.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/[0.04] text-muted">
                        <BookOpen className="size-4" strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px]">{f.location_label ?? "Unnamed location"}</p>
                        <p className="truncate text-[12px] text-muted">
                          {new Date(f.started_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} · {droneName(f.drone_id)} · {f.purpose ?? "Flight"}
                        </p>
                      </div>
                      <span className="text-[13px] tabular-nums text-ink-2">{formatDuration(f.duration_min)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={BookOpen} title="Your logbook is empty" description="Flights you record, or create from completed missions, will show here." />
              )}
            </CardContent>
          </Card>
        </Widget>

        {/* Notifications */}
        <Widget id="notifications" hidden={hidden}>
          <Card className="h-full">
            <CardHeader>
              <div>
                <CardTitle>Important notifications</CardTitle>
                <CardDescription>Only real events, never filler</CardDescription>
              </div>
              <Link href="/app/notifications" className="text-[12.5px] text-[#8fb3ff] hover:text-cyan">
                All
              </Link>
            </CardHeader>
            <CardContent>
              {data.notifications.length ? (
                <ul className="space-y-2">
                  {data.notifications.slice(0, 4).map((n) => (
                    <li key={n.id}>
                      <Link href={n.href ?? "/app/notifications"} className="flex gap-3 rounded-xl border border-line bg-surface-2/50 p-3 transition-colors hover:border-line-strong">
                        <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read_at ? "bg-white/10" : "bg-brand")} />
                        <span className="min-w-0">
                          <span className="block text-[13px] font-medium">{n.title}</span>
                          {n.body && <span className="mt-0.5 block text-[12px] leading-snug text-muted">{n.body}</span>}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState compact icon={BellOff} title="Nothing needs your attention" description="Maintenance, mission and data alerts will appear here when they happen." />
              )}
            </CardContent>
          </Card>
        </Widget>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* Fleet + usage */}
        <Widget id="fleet" hidden={hidden} className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <div>
                <CardTitle>Drones and aircraft usage</CardTitle>
                <CardDescription>Flight activity by aircraft, last 12 months</CardDescription>
              </div>
              <Link href="/app/drones" className="text-[12.5px] text-[#8fb3ff] hover:text-cyan">
                Manage drones
              </Link>
            </CardHeader>
            <CardContent>
              {byDrone.length ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-[13px]">
                    <thead className="text-[11.5px] text-subtle">
                      <tr className="border-b border-line">
                        <th className="pb-2.5 font-medium">Aircraft</th>
                        <th className="pb-2.5 font-medium">Class</th>
                        <th className="pb-2.5 font-medium">Flights</th>
                        <th className="w-[38%] pb-2.5 font-medium">Flight time</th>
                        <th className="pb-2.5 text-right font-medium">Last flown</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {byDrone.map((d) => (
                        <tr key={d.id}>
                          <td className="py-3">
                            <span className="flex items-center gap-2.5">
                              <span className="flex size-7 items-center justify-center rounded-md bg-brand-soft text-[#8fb3ff]">
                                <Plane className="size-3.5" />
                              </span>
                              <span className="font-medium">{d.name}</span>
                            </span>
                          </td>
                          <td className="py-3 text-muted">{d.classMark ? (d.classMark === "legacy" ? "Legacy" : d.classMark) : "—"}</td>
                          <td className="py-3 tabular-nums text-ink-2">{d.flights}</td>
                          <td className="py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                                <div className="h-full rounded-full bg-brand" style={{ width: `${(d.minutes / maxMinutes) * 100}%` }} />
                              </div>
                              <span className="w-16 text-right tabular-nums text-ink-2">{formatDuration(d.minutes)}</span>
                            </div>
                          </td>
                          <td className="py-3 text-right text-muted">
                            {d.lastFlown ? new Date(d.lastFlown).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "Never"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState compact icon={Plane} title="No drones registered" description="Register your aircraft to track hours, batteries and maintenance for each one." />
              )}
            </CardContent>
          </Card>
        </Widget>

        <div className="grid min-w-0 gap-4">
          {/* Batteries */}
          <Widget id="batteries" hidden={hidden}>
            <Card className="h-full">
              <CardHeader>
                <div>
                  <CardTitle>Battery health</CardTitle>
                  <CardDescription>From your recorded cycles and condition</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {data.batteries.length ? (
                  <ul className="space-y-2">
                    {data.batteries.slice(0, 4).map((b) => (
                      <li key={b.id} className="flex items-center gap-3 text-[13px]">
                        <BatteryCharging className="size-4 text-subtle" />
                        <span className="flex-1 truncate">{b.label}</span>
                        <span className="tabular-nums text-muted">{b.charge_cycles} cycles</span>
                        <Badge tone={CONDITION_TONE[b.condition]} className="capitalize">
                          {b.condition}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState compact icon={BatteryCharging} title="No batteries recorded" description="Battery tracking is part of Pro. Records are entered by you; we don't read hardware telemetry." />
                )}
              </CardContent>
            </Card>
          </Widget>

          {/* Maintenance */}
          <Widget id="maintenance" hidden={hidden}>
            <Card className="h-full">
              <CardHeader>
                <div>
                  <CardTitle>Maintenance reminders</CardTitle>
                  <CardDescription>Open items with a due date</CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {data.maintenance.length ? (
                  <ul className="space-y-2">
                    {data.maintenance.slice(0, 4).map((m) => {
                      const overdue = m.due_on ? new Date(m.due_on) < new Date(today.toDateString()) : false;
                      return (
                        <li key={m.id} className="flex items-start gap-3 text-[13px]">
                          {overdue ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" /> : <Wrench className="mt-0.5 size-4 shrink-0 text-subtle" />}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{m.title}</span>
                            <span className="text-[12px] text-muted">{droneName(m.drone_id)}</span>
                          </span>
                          <span className={cn("shrink-0 text-[12px] tabular-nums", overdue ? "text-danger" : "text-muted")}>
                            {overdue ? "Overdue" : m.due_on ? new Date(m.due_on).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <EmptyState compact icon={Wrench} title="Nothing due" description="Add inspections and repairs with due dates and we'll remind you." />
                )}
              </CardContent>
            </Card>
          </Widget>
        </div>
      </div>

      {!isSample && !isNew && data.flights.length === 0 && (
        <p className="mt-6 text-center text-[13px] text-muted">
          Want to see what a busy dashboard looks like?{" "}
          <Link href="/app?sample=1" className="inline-flex items-center gap-1 text-[#8fb3ff] hover:text-cyan">
            Preview with sample data <ArrowRight className="size-3" />
          </Link>
        </p>
      )}
    </PageBody>
  );
}
