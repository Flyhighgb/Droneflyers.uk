import { NextResponse } from "next/server";
import { getWorkspace } from "@/lib/workspace";
import { getCheck } from "@/lib/data/flight-checks";
import { hasFeature } from "@/lib/plans";
import { briefingFromRecord } from "@/lib/flight-check";
import { briefingPdf } from "@/lib/reports/briefing-pdf";

export async function GET(_: Request, { params }: RouteContext<"/app/flight-checker/[id]/pdf">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "live" && !hasFeature(ws.tier, "advanced_briefings")) return NextResponse.json({ error: "Briefing PDFs are part of FlightDesk Pro." }, { status: 403 });
  const c = await getCheck(ws, id);
  const briefing = c ? briefingFromRecord(c) : null;
  if (!c || !briefing) return NextResponse.json({ error: "Check not found." }, { status: 404 });
  const pdf = await briefingPdf({
    title: `Flight briefing: ${c.location_label ?? "location"}`,
    sample: c.data_mode === "demo",
    pilot: ws.user.name,
    flyerId: ws.profile?.flyer_id,
    operatorId: ws.profile?.operator_id,
    check: { briefing, checkedAt: c.created_at, plannedStart: c.planned_start, label: c.location_label ?? "", lat: c.latitude, lon: c.longitude, heightM: c.planned_height_m },
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="flight-briefing-${c.id.slice(0, 8)}.pdf"`, "Cache-Control": "no-store" },
  });
}
