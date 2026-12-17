import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { BatteryCondition, DroneStatus, MaintenanceKind, MissionStatus, NotificationKind } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { getDemoDashboard } from "@/lib/demo/dataset";
import { refreshNotifications } from "@/lib/data/notifications";

export type DashboardData = {
  mode: "live" | "demo";
  drones: { id: string; name: string; model: string; class_mark: string | null; status: DroneStatus }[];
  flights: { id: string; started_at: string; duration_min: number; drone_id: string | null; location_label: string | null; purpose: string | null }[];
  missions: { id: string; name: string; scheduled_start: string | null; location_label: string | null; status: MissionStatus; drone_id: string | null }[];
  batteries: { id: string; label: string; charge_cycles: number; condition: BatteryCondition; drone_id: string | null }[];
  maintenance: { id: string; title: string; due_on: string | null; drone_id: string | null; kind: MaintenanceKind }[];
  notifications: { id: string; kind: NotificationKind; title: string; body: string | null; href: string | null; read_at: string | null; created_at: string }[];
  error?: string;
};

const EMPTY: Omit<DashboardData, "mode"> = { drones: [], flights: [], missions: [], batteries: [], maintenance: [], notifications: [] };

export async function getDashboardData(ws: Workspace, opts: { sample?: boolean } = {}): Promise<DashboardData> {
  if (ws.mode === "demo" || opts.sample) return getDemoDashboard();
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { mode: "live", ...EMPTY, error: ws.setupError };
  const org = ws.organisation.id;
  await refreshNotifications();

  const since = new Date();
  since.setMonth(since.getMonth() - 12);
  const nowIso = new Date().toISOString();

  const [drones, flights, missions, batteries, maintenance, notifications] = await Promise.all([
    supabase.from("drones").select("id, nickname, manufacturer, model, class_mark, status").eq("organisation_id", org).neq("status", "archived").order("created_at"),
    supabase.from("flight_logs").select("id, started_at, duration_min, drone_id, location_label, purpose").eq("organisation_id", org).gte("started_at", since.toISOString()).order("started_at"),
    supabase.from("missions").select("id, name, scheduled_start, location_label, status, drone_id").eq("organisation_id", org).in("status", ["draft", "planned"]).gte("scheduled_start", nowIso).order("scheduled_start").limit(5),
    supabase.from("batteries").select("id, label, charge_cycles, condition, drone_id").eq("organisation_id", org).neq("condition", "retired").order("charge_cycles", { ascending: false }),
    supabase.from("maintenance_records").select("id, title, due_on, drone_id, kind").eq("organisation_id", org).eq("completed", false).not("due_on", "is", null).order("due_on").limit(6),
    supabase.from("notifications").select("id, kind, title, body, href, read_at, created_at").eq("user_id", ws.user.id).eq("show_in_app", true).order("created_at", { ascending: false }).limit(8),
  ]);

  const firstError = [drones, flights, missions, batteries, maintenance, notifications].find((r) => r.error)?.error;

  return {
    mode: "live",
    drones: (drones.data ?? []).map((d) => ({ id: d.id, name: d.nickname || `${d.manufacturer} ${d.model}`, model: `${d.manufacturer} ${d.model}`, class_mark: d.class_mark, status: d.status })),
    flights: flights.data ?? [],
    missions: missions.data ?? [],
    batteries: batteries.data ?? [],
    maintenance: maintenance.data ?? [],
    notifications: notifications.data ?? [],
    error: firstError ? "Some dashboard data couldn't be loaded. Check that the database migrations have been applied." : undefined,
  };
}

// ---------- Derived metrics (pure functions, unit-testable) ----------

export function totals(flights: DashboardData["flights"]) {
  const minutes = flights.reduce((s, f) => s + f.duration_min, 0);
  return { flights: flights.length, minutes, average: flights.length ? minutes / flights.length : 0 };
}

export function flightsByWeek(flights: DashboardData["flights"], weeks = 12, now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (weeks - 1) * 7); // Monday, n weeks ago
  const buckets = Array.from({ length: weeks }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i * 7);
    return { week: d.toISOString().slice(0, 10), label: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), flights: 0 };
  });
  for (const f of flights) {
    const idx = Math.floor((new Date(f.started_at).getTime() - start.getTime()) / (7 * 86400000));
    if (idx >= 0 && idx < weeks) buckets[idx].flights += 1;
  }
  return buckets;
}

export function hoursByMonth(flights: DashboardData["flights"], months = 6, now = new Date()) {
  const buckets = Array.from({ length: months }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString("en-GB", { month: "short" }), hours: 0 };
  });
  for (const f of flights) {
    const d = new Date(f.started_at);
    const b = buckets.find((x) => x.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (b) b.hours += f.duration_min / 60;
  }
  return buckets.map((b) => ({ ...b, hours: Math.round(b.hours * 10) / 10 }));
}

export function activityByDrone(data: Pick<DashboardData, "flights" | "drones">) {
  return data.drones
    .map((d) => {
      const fl = data.flights.filter((f) => f.drone_id === d.id);
      const minutes = fl.reduce((s, f) => s + f.duration_min, 0);
      const last = fl.at(-1)?.started_at ?? null;
      return { id: d.id, name: d.name, classMark: d.class_mark, flights: fl.length, minutes, lastFlown: last };
    })
    .sort((a, b) => b.minutes - a.minutes);
}
