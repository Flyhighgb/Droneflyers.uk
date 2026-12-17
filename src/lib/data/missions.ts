import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { FlightCheck, Mission } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { STARTER_CHECKLIST } from "@/lib/missions";

function daysFromNow(days: number, h: number, m = 0) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(h, m, 0, 0);
  return d.toISOString();
}

function demoMission(id: string, name: string, days: number, h: number, m: number, label: string, lat: number, lon: number, drone: string, status: Mission["status"], ticks = 0): Mission {
  const at = daysFromNow(days, h, m);
  return {
    id, organisation_id: "demo", created_by: null, name, location_id: null, latitude: lat, longitude: lon, location_label: label, drone_id: drone, pilot_id: null,
    scheduled_start: at, expected_duration_min: 45, max_height_m: 90, objectives: "Sample mission for the demo workspace.", notes: null,
    checklist: STARTER_CHECKLIST.map((text, i) => ({ id: `i${i}`, text, done: i < ticks, done_at: i < ticks ? at : null })),
    status, job_id: null, created_at: at, updated_at: at,
  };
}

export function demoMissions(): Mission[] {
  const list = [
    demoMission("m1", "Roof inspection · Client A", 1, 10, 30, "Sample: client rooftop", 53.3498, -1.8126, "d1", "planned", 4),
    demoMission("m2", "Estate photography", 4, 14, 0, "Sample: country estate", 52.95, -1.15, "d2", "planned"),
    demoMission("m3", "Practice: orbit shots", 9, 9, 0, "Sample: club flying field", 50.6107, -2.4537, "d2", "draft"),
    demoMission("m4", "Survey: field boundary", -6, 11, 0, "Sample: farm survey", 53.1, -1.4, "d1", "completed", 10),
  ];
  // Sample Business Hub links.
  list[0].job_id = "j1";
  list[1].job_id = "j2";
  return list;
}

export type MissionView = "upcoming" | "past" | "drafts";

export async function listMissions(ws: Workspace, view: MissionView): Promise<Mission[]> {
  const now = new Date().toISOString();
  if (ws.mode === "demo") {
    const all = demoMissions();
    if (view === "drafts") return all.filter((m) => m.status === "draft");
    if (view === "past") return all.filter((m) => m.status === "completed" || m.status === "cancelled" || (m.scheduled_start ?? "") < now).reverse();
    return all.filter((m) => m.status === "planned" && (m.scheduled_start ?? "") >= now);
  }
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return [];
  let q = supabase.from("missions").select("*").eq("organisation_id", ws.organisation.id);
  if (view === "drafts") q = q.eq("status", "draft").order("scheduled_start", { ascending: true, nullsFirst: false });
  else if (view === "past") q = q.or(`status.in.(completed,cancelled),and(status.eq.planned,scheduled_start.lt.${now})`).order("scheduled_start", { ascending: false });
  else q = q.eq("status", "planned").gte("scheduled_start", now).order("scheduled_start");
  const { data } = await q.limit(200);
  return data ?? [];
}

export async function getMission(ws: Workspace, id: string): Promise<{ mission: Mission; checks: FlightCheck[] } | null> {
  if (ws.mode === "demo") {
    const mission = demoMissions().find((m) => m.id === id);
    return mission ? { mission, checks: [] } : null;
  }
  if (!/^[0-9a-f-]{36}$/i.test(id) || !ws.organisation) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const [{ data: mission }, { data: checks }] = await Promise.all([
    supabase.from("missions").select("*").eq("id", id).eq("organisation_id", ws.organisation.id).maybeSingle(),
    supabase.from("flight_checks").select("*").eq("mission_id", id).eq("organisation_id", ws.organisation.id).order("created_at", { ascending: false }).limit(10),
  ]);
  return mission ? { mission, checks: checks ?? [] } : null;
}
