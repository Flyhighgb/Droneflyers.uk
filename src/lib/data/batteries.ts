import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Battery, MaintenanceRecord } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { DEMO_BATTERIES, DEMO_MAINTENANCE } from "@/lib/demo/dataset";

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function listBatteries(ws: Workspace, opts: { droneId?: string } = {}): Promise<{ batteries: Battery[]; error?: string }> {
  if (ws.mode === "demo") return { batteries: DEMO_BATTERIES.filter((b) => !opts.droneId || b.drone_id === opts.droneId) };
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { batteries: [] };
  let q = supabase.from("batteries").select("*").eq("organisation_id", ws.organisation.id).order("label");
  if (opts.droneId) q = q.eq("drone_id", opts.droneId);
  const { data, error } = await q;
  return { batteries: data ?? [], error: error ? "We couldn't load your batteries." : undefined };
}

export async function getBattery(ws: Workspace, id: string): Promise<{ battery: Battery; maintenance: MaintenanceRecord[]; replacedBy: Battery | null; replaces: Battery[] } | null> {
  if (ws.mode === "demo") {
    const battery = DEMO_BATTERIES.find((b) => b.id === id);
    if (!battery) return null;
    return {
      battery,
      maintenance: DEMO_MAINTENANCE.filter((m) => m.battery_id === id),
      replacedBy: DEMO_BATTERIES.find((b) => b.id === battery.replaced_by) ?? null,
      replaces: DEMO_BATTERIES.filter((b) => b.replaced_by === id),
    };
  }
  const supabase = await createClient();
  if (!supabase || !ws.organisation || !isId(id)) return null;
  const { data: battery } = await supabase.from("batteries").select("*").eq("id", id).eq("organisation_id", ws.organisation.id).maybeSingle();
  if (!battery) return null;
  const [maintenance, replacedBy, replaces] = await Promise.all([
    supabase.from("maintenance_records").select("*").eq("battery_id", id).order("created_at", { ascending: false }),
    battery.replaced_by ? supabase.from("batteries").select("*").eq("id", battery.replaced_by).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("batteries").select("*").eq("replaced_by", id),
  ]);
  return { battery, maintenance: maintenance.data ?? [], replacedBy: replacedBy.data ?? null, replaces: replaces.data ?? [] };
}
