import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, type Workspace } from "@/lib/workspace";
import { hasFeature, minTierFor, type Feature } from "@/lib/plans";

const NAMES: Partial<Record<Feature, string>> = {
  batteries: "Battery management",
  maintenance: "Maintenance tracking",
  customers: "Customer management",
  jobs: "Job management",
  documents: "Documents",
};

/**
 * Server-side check before any write. The database enforces the same rules
 * through RLS; this gives a clear message instead of a generic failure.
 */
export async function writeContext(feature: Feature) {
  const ws: Workspace = await getWorkspace();
  if (ws.mode === "demo") return { error: "Changes can't be saved in the demo workspace." } as const;
  if (!ws.organisation) return { error: "Your workspace isn't set up yet." } as const;
  if (!hasFeature(ws.tier, feature)) return { error: `${NAMES[feature] ?? "This feature"} is part of ${minTierFor(feature).name}.` } as const;
  if (ws.organisation.role === "viewer") return { error: "Viewers can't make changes in this workspace." } as const;
  const supabase = await createClient();
  if (!supabase) return { error: "The database isn't configured." } as const;
  return { ws, org: ws.organisation.id, supabase } as const;
}

export function issues(error: { issues: { path: PropertyKey[]; message: string }[] }) {
  const out: Record<string, string[]> = {};
  for (const i of error.issues) (out[String(i.path[0] ?? "form")] ??= []).push(i.message);
  return out;
}

export type WriteContext = Exclude<Awaited<ReturnType<typeof writeContext>>, { error: string }>;
