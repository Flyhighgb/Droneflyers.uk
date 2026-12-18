import { NextResponse, type NextRequest } from "next/server";
import { airspaceZones } from "@/lib/providers/aviation";
import { bboxTooLarge, parseBbox } from "@/lib/aviation/zones";
import { isSupabaseConfigured } from "@/lib/env";
import { getUser } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";

/** GET /api/airspace?bbox=west,south,east,north → drone zones for the map overlay. */
export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`airspace:${ip}`, 120, 60_000).ok) return NextResponse.json({ status: "error", reason: "Too many map requests. Please wait a moment." }, { status: 429 });
  const bbox = parseBbox(request.nextUrl.searchParams.get("bbox"));
  if (!bbox) return NextResponse.json({ status: "error", reason: "Invalid map area." }, { status: 400 });
  if (bboxTooLarge(bbox)) return NextResponse.json({ status: "zoom", reason: "Zoom in to see drone zones." });

  const demo = !isSupabaseConfigured();
  if (!demo) {
    const { user } = await getUser();
    if (!user) return NextResponse.json({ status: "error", reason: "Sign in to see drone zones." }, { status: 401 });
  }
  const result = await airspaceZones({ demo }, bbox);
  return NextResponse.json(result, { headers: { "Cache-Control": "private, max-age=300" } });
}
