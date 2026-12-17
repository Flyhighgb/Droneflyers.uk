import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Drone, FlightLog, Battery, MaintenanceRecord } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { DEMO_BATTERIES, DEMO_DRONES, DEMO_MAINTENANCE, getDemoFlights } from "@/lib/demo/dataset";
import { parseSpecs, type DroneSpecs } from "@/lib/drone-specs";

export type DroneListItem = Drone & { flights: number; minutes: number; lastFlown: string | null; imageUrl: string | null };

export function droneName(d: Pick<Drone, "nickname" | "manufacturer" | "model">) {
  return d.nickname || `${d.manufacturer} ${d.model}`;
}

async function signedUrls(paths: string[]) {
  const supabase = await createClient();
  if (!supabase || paths.length === 0) return new Map<string, string>();
  const { data } = await supabase.storage.from("aircraft-images").createSignedUrls(paths, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl]));
}

export async function listDrones(ws: Workspace, opts: { archived?: boolean } = {}): Promise<{ drones: DroneListItem[]; error?: string }> {
  if (ws.mode === "demo") {
    const flights = getDemoFlights();
    return {
      drones: DEMO_DRONES.filter((d) => (opts.archived ? d.status === "archived" : d.status !== "archived")).map((d) => {
        const f = flights.filter((x) => x.drone_id === d.id);
        return { ...d, flights: f.length, minutes: f.reduce((s, x) => s + x.duration_min, 0), lastFlown: f.at(-1)?.started_at ?? null, imageUrl: null };
      }),
    };
  }
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { drones: [] };
  let q = supabase.from("drones").select("*").eq("organisation_id", ws.organisation.id).order("created_at");
  q = opts.archived ? q.eq("status", "archived") : q.neq("status", "archived");
  const [{ data, error }, { data: logs }] = await Promise.all([
    q,
    supabase.from("flight_logs").select("drone_id, duration_min, started_at").eq("organisation_id", ws.organisation.id).order("started_at"),
  ]);
  if (error) return { drones: [], error: "We couldn't load your drones." };
  const urls = await signedUrls((data ?? []).map((d) => d.image_path).filter((p): p is string => Boolean(p)));
  return {
    drones: (data ?? []).map((d) => {
      const f = (logs ?? []).filter((l) => l.drone_id === d.id);
      return { ...d, flights: f.length, minutes: f.reduce((s, x) => s + x.duration_min, 0), lastFlown: f.at(-1)?.started_at ?? null, imageUrl: d.image_path ? (urls.get(d.image_path) ?? null) : null };
    }),
  };
}

export type DroneProfile = {
  drone: Drone;
  imageUrl: string | null;
  flights: FlightLog[];
  batteries: Battery[];
  maintenance: MaintenanceRecord[];
};

export async function getDroneProfile(ws: Workspace, id: string): Promise<DroneProfile | null> {
  if (ws.mode === "demo") {
    const drone = DEMO_DRONES.find((d) => d.id === id);
    if (!drone) return null;
    return { drone, imageUrl: null, flights: getDemoFlights().filter((f) => f.drone_id === id).reverse(),
      batteries: DEMO_BATTERIES.filter((b) => b.drone_id === id),
      maintenance: DEMO_MAINTENANCE.filter((m) => m.drone_id === id).sort((a, b) => (b.performed_on ?? b.due_on ?? "").localeCompare(a.performed_on ?? a.due_on ?? "")),
    };
  }
  const supabase = await createClient();
  if (!supabase || !ws.organisation || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data: drone } = await supabase.from("drones").select("*").eq("id", id).eq("organisation_id", ws.organisation.id).maybeSingle();
  if (!drone) return null;
  const [flights, batteries, maintenance, urls] = await Promise.all([
    supabase.from("flight_logs").select("*").eq("drone_id", id).order("started_at", { ascending: false }),
    supabase.from("batteries").select("*").eq("drone_id", id).order("label"),
    supabase.from("maintenance_records").select("*").eq("drone_id", id).order("completed").order("due_on").order("performed_on", { ascending: false }),
    signedUrls(drone.image_path ? [drone.image_path] : []),
  ]);
  return {
    drone,
    imageUrl: drone.image_path ? (urls.get(drone.image_path) ?? null) : null,
    flights: flights.data ?? [],
    batteries: batteries.data ?? [],
    maintenance: maintenance.data ?? [],
  };
}

/** Lightweight list for aircraft pickers (weather, flight checker). Excludes archived aircraft. */
export type DroneOption = { id: string; name: string; specs: DroneSpecs; massG: number | null; hasCamera: boolean; status: Drone["status"]; classMark: string | null };

export async function listDroneOptions(ws: Workspace): Promise<DroneOption[]> {
  const map = (d: Drone): DroneOption => ({
    id: d.id,
    name: droneName(d),
    specs: parseSpecs(d.specs),
    massG: d.takeoff_mass_g,
    hasCamera: d.has_camera,
    status: d.status,
    classMark: d.class_mark,
  });
  if (ws.mode === "demo") return DEMO_DRONES.filter((d) => d.status !== "archived").map(map);
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return [];
  const { data } = await supabase.from("drones").select("*").eq("organisation_id", ws.organisation.id).neq("status", "archived").order("created_at");
  return (data ?? []).map(map);
}
