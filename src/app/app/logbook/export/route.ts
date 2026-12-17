import { NextResponse, type NextRequest } from "next/server";
import { getWorkspace } from "@/lib/workspace";
import { getLogbook } from "@/lib/data/logbook";
import { hasFeature } from "@/lib/plans";
import { logbookCsv, logbookPdf } from "@/lib/reports/logbook";

export async function GET(request: NextRequest) {
  const ws = await getWorkspace();
  const sp = request.nextUrl.searchParams;
  const format = sp.get("format") === "pdf" ? "pdf" : "csv";
  // Exports are a Pro feature, enforced here on the server.
  if (ws.mode === "live" && !hasFeature(ws.tier, "reports")) {
    return NextResponse.json({ error: "PDF and CSV reports are part of FlightDesk Pro." }, { status: 403 });
  }
  const filters = { drone: sp.get("drone") ?? undefined, from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined };
  const { flights, drones } = await getLogbook(ws, filters);
  const ctx = {
    flights,
    droneNames: new Map(drones.map((d) => [d.id, d.name])),
    pilot: ws.user.name,
    flyerId: ws.profile?.flyer_id,
    operatorId: ws.profile?.operator_id,
    filterNote: [filters.from && `From ${filters.from}`, filters.to && `to ${filters.to}`, ws.mode === "demo" && "SAMPLE DATA – NOT A REAL LOGBOOK"].filter(Boolean).join(" ") || undefined,
  };
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "csv") {
    return new NextResponse(logbookCsv(ctx), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="flightdesk-logbook-${stamp}.csv"`, "Cache-Control": "no-store" },
    });
  }
  const pdf = await logbookPdf(ctx);
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="flightdesk-logbook-${stamp}.pdf"`, "Cache-Control": "no-store" },
  });
}
