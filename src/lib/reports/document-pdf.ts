import "server-only";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { Writer } from "./briefing-pdf";
import { docKindLabel, riskBand, riskScore, TEMPLATE_DISCLAIMER, type DocumentContent } from "@/lib/documents/schema";
import { fmtDay } from "@/lib/batteries";
import { formatUkTime } from "@/lib/time";
import type { DocumentKind, DocumentStatus } from "@/lib/supabase/types";

export type DocumentPdfInput = {
  title: string;
  kind: DocumentKind;
  status: DocumentStatus;
  sample: boolean;
  organisation: string;
  author: string;
  updatedAt: string;
  links: { job: string | null; mission: string | null; drone: string | null };
  content: DocumentContent;
};

const YESNO: Record<string, string> = { yes: "Yes", no: "No", na: "N/A" };
const GREY: [number, number, number] = [0.38, 0.43, 0.52];

export async function documentPdf(input: DocumentPdfInput) {
  const doc = await PDFDocument.create();
  doc.setTitle(input.title);
  doc.setProducer("DroneFlyers FlightDesk");
  const w = new Writer(
    doc,
    await doc.embedFont(StandardFonts.Helvetica),
    await doc.embedFont(StandardFonts.HelveticaBold),
    `${input.organisation} · ${docKindLabel(input.kind)} · exported ${formatUkTime(new Date(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK`,
  );

  w.text(input.organisation, { size: 9, color: [0.16, 0.4, 0.94], gap: 2 });
  w.text(input.title, { size: 18, bold: true, gap: 4 });
  if (input.sample) w.text("SAMPLE DATA – illustrative document from the demo workspace.", { size: 10, bold: true, color: [0.55, 0.3, 0.85], gap: 4 });
  if (input.status === "draft") w.text("DRAFT – not marked as final.", { size: 10, bold: true, color: [0.7, 0.45, 0], gap: 4 });
  const meta = [
    docKindLabel(input.kind),
    input.content.templateName ? `Template: ${input.content.templateName}` : null,
    `Prepared by ${input.author}`,
    `Last updated ${formatUkTime(input.updatedAt, { day: "numeric", month: "short", year: "numeric" })}`,
  ].filter(Boolean);
  w.text(meta.join("   ·   "), { size: 9, color: GREY });
  const links = [input.links.job && `Job: ${input.links.job}`, input.links.mission && `Mission: ${input.links.mission}`, input.links.drone && `Aircraft: ${input.links.drone}`].filter(Boolean);
  if (links.length) w.text(links.join("   ·   "), { size: 9, color: GREY });
  w.rule();

  for (const s of input.content.schema) {
    w.heading(s.title);
    for (const f of s.fields) {
      const v = input.content.values[f.id];
      if (f.type === "check") {
        w.text(`[${v === true ? "X" : " "}]  ${f.label}`, { size: 10 });
        continue;
      }
      if (f.type === "risks") {
        const rows = Array.isArray(v) ? v : [];
        w.text(f.label, { size: 9, color: GREY });
        if (!rows.length) w.text("No hazards recorded.", { size: 10, gap: 4 });
        rows.forEach((r, i) => {
          const b = riskBand(riskScore(r.likelihood, r.severity));
          const a = riskBand(riskScore(r.residual_likelihood, r.residual_severity));
          w.text(`${i + 1}. ${r.hazard || "Untitled hazard"}`, { size: 10.5, bold: true });
          if (r.who) w.text(`Who might be harmed: ${r.who}`, { size: 9.5, indent: 12 });
          w.text(`Initial risk: ${b.label}${r.likelihood && r.severity ? ` (L${r.likelihood} x S${r.severity})` : ""}    Residual risk: ${a.label}${r.residual_likelihood && r.residual_severity ? ` (L${r.residual_likelihood} x S${r.residual_severity})` : ""}`, { size: 9.5, indent: 12 });
          if (r.mitigation) w.text(`Control measures: ${r.mitigation}`, { size: 9.5, indent: 12, gap: 4 });
        });
        continue;
      }
      const text = v == null || v === "" ? "Not answered" : f.type === "yesno" ? YESNO[String(v)] : f.type === "date" ? fmtDay(String(v)) : String(v);
      w.text(f.label, { size: 9, color: GREY, gap: 0 });
      for (const para of text.split(/\n+/)) w.text(para, { size: 10.5, color: v == null || v === "" ? GREY : undefined, gap: 1 });
      w.y -= 3;
    }
  }

  w.rule();
  w.text(TEMPLATE_DISCLAIMER, { size: 8.5, color: GREY });
  return doc.save();
}
