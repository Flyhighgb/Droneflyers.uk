import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { FlightCheck } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";

export async function recentChecks(ws: Workspace, limit = 10): Promise<FlightCheck[]> {
  if (ws.mode === "demo" || !ws.organisation) return [];
  const supabase = await createClient();
  if (!supabase) return [];
  const { data } = await supabase.from("flight_checks").select("*").eq("organisation_id", ws.organisation.id).order("created_at", { ascending: false }).limit(limit);
  return data ?? [];
}

export async function getCheck(ws: Workspace, id: string): Promise<FlightCheck | null> {
  if (ws.mode === "demo" || !ws.organisation || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.from("flight_checks").select("*").eq("id", id).eq("organisation_id", ws.organisation.id).maybeSingle();
  return data;
}
