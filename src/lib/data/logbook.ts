import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { FlightLog } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { DEMO_DRONES, getDemoFlights } from "@/lib/demo/dataset";
import { hasFeature } from "@/lib/plans";
import { droneName } from "./drones";

/** Free Flyer shows the most recent flights; full history is a Pro feature. Records are never deleted. */
export const FREE_HISTORY_LIMIT = 50;

export type LogbookFilters = { drone?: string; from?: string; to?: string };
export type LogbookResult = {
  flights: FlightLog[];
  drones: { id: string; name: string; archived: boolean }[];
  truncated: boolean;
  totalCount: number;
  error?: string;
};

export async function getLogbook(ws: Workspace, filters: LogbookFilters = {}): Promise<LogbookResult> {
  if (ws.mode === "demo") {
    let flights = getDemoFlights().reverse();
    if (filters.drone) flights = flights.filter((f) => f.drone_id === filters.drone);
    if (filters.from) flights = flights.filter((f) => f.started_at.slice(0, 10) >= filters.from!);
    if (filters.to) flights = flights.filter((f) => f.started_at.slice(0, 10) <= filters.to!);
    return { flights, drones: DEMO_DRONES.map((d) => ({ id: d.id, name: droneName(d), archived: false })), truncated: false, totalCount: flights.length };
  }
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { flights: [], drones: [], truncated: false, totalCount: 0 };
  const full = hasFeature(ws.tier, "reports");

  let q = supabase.from("flight_logs").select("*", { count: "exact" }).eq("organisation_id", ws.organisation.id).order("started_at", { ascending: false });
  if (filters.drone && /^[0-9a-f-]{36}$/i.test(filters.drone)) q = q.eq("drone_id", filters.drone);
  if (filters.from && /^\d{4}-\d{2}-\d{2}$/.test(filters.from)) q = q.gte("started_at", `${filters.from}T00:00:00Z`);
  if (filters.to && /^\d{4}-\d{2}-\d{2}$/.test(filters.to)) q = q.lte("started_at", `${filters.to}T23:59:59Z`);
  if (!full) q = q.limit(FREE_HISTORY_LIMIT);

  const [{ data, count, error }, { data: drones }] = await Promise.all([
    q,
    supabase.from("drones").select("id, nickname, manufacturer, model, status").eq("organisation_id", ws.organisation.id).order("created_at"),
  ]);
  return {
    flights: data ?? [],
    drones: (drones ?? []).map((d) => ({ id: d.id, name: droneName(d), archived: d.status === "archived" })),
    truncated: !full && (count ?? 0) > FREE_HISTORY_LIMIT,
    totalCount: count ?? 0,
    error: error ? "We couldn't load your logbook." : undefined,
  };
}

export async function getFlight(ws: Workspace, id: string) {
  if (ws.mode === "demo" || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return null;
  const { data } = await supabase.from("flight_logs").select("*").eq("id", id).eq("organisation_id", ws.organisation.id).maybeSingle();
  return data;
}
