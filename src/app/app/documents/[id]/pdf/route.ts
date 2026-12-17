import { NextResponse } from "next/server";
import { getWorkspace } from "@/lib/workspace";
import { getDocument, linkNames } from "@/lib/data/business";
import { hasFeature } from "@/lib/plans";
import { parseContent } from "@/lib/documents/schema";
import { documentPdf } from "@/lib/reports/document-pdf";

export async function GET(_: Request, { params }: RouteContext<"/app/documents/[id]/pdf">) {
  const { id } = await params;
  const ws = await getWorkspace();
  // Reading stays available after a downgrade (RLS allows reads); export is a Professional feature.
  if (ws.mode === "live" && !hasFeature(ws.tier, "documents")) return NextResponse.json({ error: "Document export is part of FlightDesk Professional." }, { status: 403 });
  const doc = await getDocument(ws, id);
  if (!doc || doc.file_path) return NextResponse.json({ error: "Document not found." }, { status: 404 });
  const pdf = await documentPdf({
    title: doc.title,
    kind: doc.kind,
    status: doc.status,
    sample: ws.mode === "demo",
    organisation: ws.organisation?.name ?? "FlightDesk",
    author: ws.user.name,
    updatedAt: doc.updated_at,
    links: await linkNames(ws, doc),
    content: parseContent(doc.content),
  });
  const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "document";
  return new NextResponse(Buffer.from(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${slug}.pdf"`, "Cache-Control": "no-store" },
  });
}
