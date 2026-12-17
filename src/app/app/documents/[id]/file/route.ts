import { NextResponse } from "next/server";
import { getWorkspace } from "@/lib/workspace";
import { fileMeta, getDocument, signedFileUrl } from "@/lib/data/business";

/** Sends the user to a five-minute signed link for a private uploaded file. */
export async function GET(_: Request, { params }: RouteContext<"/app/documents/[id]/file">) {
  const { id } = await params;
  const ws = await getWorkspace();
  if (ws.mode === "demo") return NextResponse.json({ error: "There are no files in the demo workspace." }, { status: 404 });
  const doc = await getDocument(ws, id);
  if (!doc?.file_path) return NextResponse.json({ error: "File not found." }, { status: 404 });
  const url = await signedFileUrl(ws, doc.file_path, fileMeta(doc).name);
  if (!url) return NextResponse.json({ error: "The file couldn't be retrieved." }, { status: 502 });
  return NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
}
