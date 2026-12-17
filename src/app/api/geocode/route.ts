import { NextResponse, type NextRequest } from "next/server";
import { geocoderEnabled, reverseGeocode, searchPlaces } from "@/lib/providers/geocode";
import { rateLimit } from "@/lib/rate-limit";

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!rateLimit(`geo:${ip}`, 60, 60_000).ok) return NextResponse.json({ error: "Too many searches. Please wait a moment." }, { status: 429 });
  if (!geocoderEnabled()) return NextResponse.json({ error: "Location search isn't configured." }, { status: 503 });
  const sp = request.nextUrl.searchParams;
  try {
    if (sp.has("lat") && sp.has("lon")) {
      const lat = Number(sp.get("lat"));
      const lon = Number(sp.get("lon"));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return NextResponse.json({ error: "Invalid coordinates." }, { status: 400 });
      return NextResponse.json({ label: await reverseGeocode(lat, lon) });
    }
    return NextResponse.json({ results: await searchPlaces(sp.get("q") ?? "") });
  } catch {
    return NextResponse.json({ error: "Location search is unavailable right now. You can still pick a point on the map." }, { status: 502 });
  }
}
