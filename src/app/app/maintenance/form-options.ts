import "server-only";
import type { Workspace } from "@/lib/workspace";
import { listDroneOptions } from "@/lib/data/drones";
import { listBatteries } from "@/lib/data/batteries";

/** Aircraft and batteries for the maintenance form, keeping any already-linked archived/retired item selectable. */
export async function maintenanceOptions(ws: Workspace, keep: { drone_id?: string | null; battery_id?: string | null } = {}) {
  const [drones, { batteries }] = await Promise.all([listDroneOptions(ws), listBatteries(ws)]);
  const d = drones.map((x) => ({ id: x.id, name: x.name }));
  if (keep.drone_id && !d.some((x) => x.id === keep.drone_id)) d.push({ id: keep.drone_id, name: "Archived aircraft" });
  const b = batteries.filter((x) => x.condition !== "retired" || x.id === keep.battery_id).map((x) => ({ id: x.id, label: x.label, drone_id: x.drone_id }));
  return { drones: d, batteries: b };
}
