import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { getUser } from "@/lib/supabase/server";
import { checkFreshness, type AirspaceRecord } from "@/lib/aviation/evaluate";
import { MAX_SPAN_DEG, MAX_ZONES, parseBbox, SAMPLE_ZONES, toZones } from "@/lib/aviation/zones";
import { parseIntervalMs } from "@/lib/time";

export const dynamic = "force-dynamic";

type Body =
  | { status: "ok"; zones: ReturnType<typeof toZones>; source: string | null; sample: boolean; truncated: boolean }
  | { status: "zoom" | "unavailable" | "signed_out"; reason: string };

const json = (b: Body, status = 200) => NextResponse.json(b, { status, headers: { "cache-control": "no-store" } });

/**
 * Airspace zones inside a map view, for drawing. Uses the same imported data
 * and the same freshness rule as the flight checker: out-of-date or missing
 * data is reported, never replaced with a guess. Signed-in users only (the
 * data is read through RLS). The demo workspace gets clearly fictional zones.
 */
export async function GET(request: NextRequest) {
  const bbox = parseBbox(request.nextUrl.searchParams.get("bbox"));
  if (!bbox) return json({ status: "unavailable", reason: "Invalid map area." }, 400);
  const [w, s, e, n] = bbox;

  const now = Date.now();
  const tooWide = e - w > MAX_SPAN_DEG || n - s > MAX_SPAN_DEG;
  const zoomIn = () => json({ status: "zoom", reason: "Zoom in to see airspace zones." });
  if (!isSupabaseConfigured()) {
    if (tooWide) return zoomIn();
    return json({ status: "ok", zones: toZones(SAMPLE_ZONES, now, true), source: "FlightDesk sample data (not real airspace)", sample: true, truncated: false });
  }
  const { supabase, user } = await getUser();
  if (!supabase || !user) return json({ status: "signed_out", reason: "Sign in to see airspace zones." }, 401);
  if (process.env.AVIATION_DATA === "off") return json({ status: "unavailable", reason: "Airspace data is switched off on this service." });

  const { data: st } = await supabase.from("integration_status").select("configured, last_success_at, stale_after").eq("key", "uk-airspace").maybeSingle();
  const fresh = checkFreshness(st ? { configured: st.configured, last_success_at: st.last_success_at, stale_after_ms: parseIntervalMs(st.stale_after) ?? 28 * 86_400_000 } : null, new Date(now), "airspace");
  if (!fresh.ok) return json({ status: "unavailable", reason: fresh.reason });
  if (tooWide) return zoomIn();

  const { data, error } = await supabase
    .from("airspace_data")
    .select("id, source, category, name, lower_limit_m, upper_limit_m, geometry, valid_from, valid_to, effective_cycle")
    .lte("min_lat", n)
    .gte("max_lat", s)
    .lte("min_lon", e)
    .gte("max_lon", w)
    .limit(MAX_ZONES + 1);
  if (error) return json({ status: "unavailable", reason: "The airspace data couldn't be read. Try again shortly." }, 500);
  const rows = (data ?? []) as unknown as AirspaceRecord[];
  const sources = [...new Set(rows.map((r) => `${r.source}${r.effective_cycle ? `, cycle ${r.effective_cycle}` : ""}`))];
  return json({ status: "ok", zones: toZones(rows.slice(0, MAX_ZONES), now), source: sources.join("; ") || null, sample: false, truncated: rows.length > MAX_ZONES });
}
