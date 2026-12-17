import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { MaintenanceRecord } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { DEMO_MAINTENANCE } from "@/lib/demo/dataset";

export type MaintenanceView = "open" | "done" | "all";

export async function listMaintenance(ws: Workspace, view: MaintenanceView = "open", opts: { droneId?: string } = {}): Promise<{ records: MaintenanceRecord[]; error?: string }> {
  const sort = (list: MaintenanceRecord[]) =>
    [...list].sort((a, b) =>
      view === "open"
        ? (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999")
        : (b.performed_on ?? b.due_on ?? b.created_at).localeCompare(a.performed_on ?? a.due_on ?? a.created_at),
    );
  const filter = (m: MaintenanceRecord) => (view === "all" || (view === "done") === m.completed) && (!opts.droneId || m.drone_id === opts.droneId);
  if (ws.mode === "demo") return { records: sort(DEMO_MAINTENANCE.filter(filter)) };
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { records: [] };
  let q = supabase.from("maintenance_records").select("*").eq("organisation_id", ws.organisation.id).limit(500);
  if (view !== "all") q = q.eq("completed", view === "done");
  if (opts.droneId) q = q.eq("drone_id", opts.droneId);
  const { data, error } = await q;
  return { records: sort(data ?? []), error: error ? "We couldn't load maintenance records." : undefined };
}

export async function getMaintenance(ws: Workspace, id: string): Promise<MaintenanceRecord | null> {
  if (ws.mode === "demo") return DEMO_MAINTENANCE.find((m) => m.id === id) ?? null;
  const supabase = await createClient();
  if (!supabase || !ws.organisation || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await supabase.from("maintenance_records").select("*").eq("id", id).eq("organisation_id", ws.organisation.id).maybeSingle();
  return data;
}
