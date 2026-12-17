import { NextResponse } from "next/server";
import { getWorkspace } from "@/lib/workspace";
import { getMission } from "@/lib/data/missions";
import { listDroneOptions } from "@/lib/data/drones";
import { hasFeature } from "@/lib/plans";
import { parseChecklist } from "@/lib/missions";
import { briefingFromRecord } from "@/lib/flight-check";
import { briefingPdf } from "@/lib/reports/briefing-pdf";

export async function GET(_: Request, { params }: RouteContext<"/app/missions/[id]/briefing">) {
  const { id } = await params;
  const ws = await getWorkspace();
  // Mission briefings are a Pro feature, enforced here on the server.
  if (ws.mode === "live" && !(hasFeature(ws.tier, "missions") && hasFeature(ws.tier, "advanced_briefings")))
    return NextResponse.json({ error: "Mission briefings are part of FlightDesk Pro." }, { status: 403 });
  const found = await getMission(ws, id);
  if (!found) return NextResponse.json({ error: "Mission not found." }, { status: 404 });
  const { mission: m, checks } = found;
  const drones = await listDroneOptions(ws);
  const latest = checks[0];
  const briefing = latest ? briefingFromRecord(latest) : null;
  const pdf = await briefingPdf({
    title: m.name,
    sample: ws.mode === "demo",
    pilot: ws.user.name,
    flyerId: ws.profile?.flyer_id,
    operatorId: ws.profile?.operator_id,
    mission: {
      when: m.scheduled_start,
      location: m.location_label,
      lat: m.latitude,
      lon: m.longitude,
      aircraft: drones.find((d) => d.id === m.drone_id)?.name ?? null,
      durationMin: m.expected_duration_min,
      heightM: m.max_height_m,
      objectives: m.objectives,
      notes: m.notes,
      checklist: parseChecklist(m.checklist),
    },
    check: latest && briefing ? { briefing, checkedAt: latest.created_at, plannedStart: latest.planned_start, label: latest.location_label ?? "", lat: latest.latitude, lon: latest.longitude, heightM: latest.planned_height_m } : null,
  });
  const slug = m.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "mission";
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="briefing-${slug}.pdf"`, "Cache-Control": "no-store" },
  });
}
