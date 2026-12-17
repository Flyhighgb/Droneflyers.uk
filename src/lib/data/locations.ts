import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Workspace } from "@/lib/workspace";
import type { SavedLocation } from "@/lib/location";
import { getPlan } from "@/lib/plans";

/** Sample sites for the demo workspace (labelled; weather there is sample data too). */
const DEMO_LOCATIONS: SavedLocation[] = [
  { id: "demo-l1", name: "Sample: Peak District field", latitude: 53.3498, longitude: -1.8126, postcode: null, sample: true },
  { id: "demo-l2", name: "Sample: Coastal survey site", latitude: 50.6107, longitude: -2.4537, postcode: null, sample: true },
];

export async function listLocations(ws: Workspace): Promise<{ locations: SavedLocation[]; canSave: boolean; limitNote: string | null }> {
  if (ws.mode === "demo") return { locations: DEMO_LOCATIONS, canSave: false, limitNote: "Saving is disabled in the demo workspace." };
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { locations: [], canSave: false, limitNote: null };
  const { data } = await supabase
    .from("flight_locations")
    .select("id, name, latitude, longitude, postcode")
    .eq("organisation_id", ws.organisation.id)
    .order("created_at");
  const locations = data ?? [];
  const limit = getPlan(ws.tier).limits.savedLocations;
  const writer = ws.organisation.role !== "viewer";
  const atLimit = limit != null && locations.length >= limit;
  return {
    locations,
    canSave: writer && !atLimit,
    limitNote: !writer ? null : atLimit ? `${getPlan(ws.tier).short} includes ${limit} saved locations. Upgrade to Pro for unlimited.` : null,
  };
}
