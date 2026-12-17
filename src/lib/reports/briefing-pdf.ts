import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { OUTCOME_COPY, type Briefing, type ItemStatus } from "@/lib/briefing";
import { formatCoords } from "@/lib/location";
import { formatUkTime } from "@/lib/time";
import type { ChecklistItem } from "@/lib/missions";
import { safe } from "./logbook";

/** A4 portrait document writer with simple flowing text. */
export class Writer {
  page!: PDFPage;
  y = 0;
  readonly W = 595.28;
  readonly H = 841.89;
  readonly M = 48;
  pageNo = 0;
  constructor(
    readonly doc: PDFDocument,
    readonly font: PDFFont,
    readonly bold: PDFFont,
    readonly footer: string,
  ) {
    this.newPage();
  }
  newPage() {
    this.page = this.doc.addPage([this.W, this.H]);
    this.pageNo++;
    this.y = this.H - this.M;
    this.page.drawText(safe(this.footer, this.font), { x: this.M, y: 24, size: 7.5, font: this.font, color: rgb(0.45, 0.5, 0.58) });
    this.page.drawText(`Page ${this.pageNo}`, { x: this.W - this.M - 30, y: 24, size: 7.5, font: this.font, color: rgb(0.45, 0.5, 0.58) });
  }
  ensure(h: number) {
    if (this.y - h < 48) this.newPage();
  }
  wrap(text: string, size: number, width: number, font = this.font) {
    const words = safe(text, font).split(/\s+/);
    const lines: string[] = [];
    let line = "";
    for (const w of words) {
      const t = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(t, size) > width && line) {
        lines.push(line);
        line = w;
      } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }
  text(text: string, opts: { size?: number; bold?: boolean; color?: [number, number, number]; indent?: number; gap?: number } = {}) {
    const size = opts.size ?? 9.5;
    const font = opts.bold ? this.bold : this.font;
    const x = this.M + (opts.indent ?? 0);
    for (const l of this.wrap(text, size, this.W - this.M - x, font)) {
      this.ensure(size + 4);
      this.page.drawText(l, { x, y: this.y - size, size, font, color: rgb(...(opts.color ?? [0.06, 0.09, 0.16])) });
      this.y -= size + 3.5;
    }
    this.y -= opts.gap ?? 2;
  }
  rule() {
    this.ensure(12);
    this.y -= 4;
    this.page.drawLine({ start: { x: this.M, y: this.y }, end: { x: this.W - this.M, y: this.y }, thickness: 0.6, color: rgb(0.86, 0.89, 0.93) });
    this.y -= 10;
  }
  heading(t: string) {
    this.ensure(40);
    this.y -= 6;
    this.text(t, { size: 12, bold: true, gap: 4 });
  }
}

const STATUS_LABEL: Record<ItemStatus, string> = {
  clear: "NONE FOUND",
  caution: "CAUTION",
  restriction: "RESTRICTION",
  unavailable: "NOT CHECKED",
  manual: "CHECK YOURSELF",
  info: "INFO",
};
const STATUS_COLOR: Record<ItemStatus, [number, number, number]> = {
  clear: [0.05, 0.5, 0.33],
  caution: [0.7, 0.45, 0],
  restriction: [0.78, 0.15, 0.15],
  unavailable: [0.4, 0.45, 0.52],
  manual: [0.16, 0.4, 0.94],
  info: [0.4, 0.45, 0.52],
};

export type BriefingPdfInput = {
  title: string;
  sample: boolean;
  pilot: string;
  flyerId?: string | null;
  operatorId?: string | null;
  mission?: { when: string | null; location: string | null; lat: number | null; lon: number | null; aircraft: string | null; durationMin: number | null; heightM: number | null; objectives: string | null; notes: string | null; checklist: ChecklistItem[] };
  check?: { briefing: Briefing; checkedAt: string | null; plannedStart: string; label: string; lat: number; lon: number; heightM: number | null } | null;
};

export async function briefingPdf(input: BriefingPdfInput) {
  const doc = await PDFDocument.create();
  doc.setTitle(input.title);
  doc.setProducer("DroneFlyers FlightDesk");
  const w = new Writer(
    doc,
    await doc.embedFont(StandardFonts.Helvetica),
    await doc.embedFont(StandardFonts.HelveticaBold),
    `FlightDesk briefing · generated ${formatUkTime(new Date(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK · A planning aid, not a permission to fly.`,
  );

  w.text("DroneFlyers FlightDesk", { size: 9, color: [0.16, 0.4, 0.94], gap: 2 });
  w.text(input.title, { size: 18, bold: true, gap: 4 });
  if (input.sample) w.text("SAMPLE DATA – NOT A REAL BRIEFING. Results are illustrative and are not aviation data for any location.", { size: 10, bold: true, color: [0.55, 0.3, 0.85], gap: 6 });
  w.text([`Pilot: ${input.pilot}`, input.flyerId ? `Flyer ID: ${input.flyerId}` : null, input.operatorId ? `Operator ID: ${input.operatorId}` : null].filter(Boolean).join("   ·   "), { size: 9, color: [0.38, 0.43, 0.52] });
  w.rule();

  if (input.mission) {
    const m = input.mission;
    w.heading("Mission");
    const rows: [string, string][] = [
      ["When", m.when ? `${formatUkTime(m.when, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK` : "Not set"],
      ["Location", m.location ? `${m.location}${m.lat != null && m.lon != null ? ` (${formatCoords(m.lat, m.lon)})` : ""}` : "Not set"],
      ["Aircraft", m.aircraft ?? "Not selected"],
      ["Duration", m.durationMin ? `${m.durationMin} minutes` : "Not set"],
      ["Max height", m.heightM != null ? `${m.heightM} m` : "Not set"],
    ];
    for (const [k, v] of rows) w.text(`${k}:  ${v}`, { size: 10 });
    if (m.objectives) w.text(`Objectives: ${m.objectives}`, { size: 10, gap: 2 });
    if (m.notes) w.text(`Notes: ${m.notes}`, { size: 10, gap: 2 });
  }

  if (input.check) {
    const { briefing: b } = input.check;
    w.heading("Flight check");
    w.text(`${input.sample ? "Sample result: " : ""}${OUTCOME_COPY[b.outcome]}`, { size: 12, bold: true });
    w.text(b.headline, { size: 9.5 });
    w.text(
      `For ${formatUkTime(input.check.plannedStart, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} UK at ${input.check.label} (${formatCoords(input.check.lat, input.check.lon)}), up to ${input.check.heightM ?? "?"} m.${input.check.checkedAt ? ` Checked ${formatUkTime(input.check.checkedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} UK.` : ""}`,
      { size: 9, color: [0.38, 0.43, 0.52], gap: 4 },
    );
    for (const warning of b.warnings) w.text(`! ${warning}`, { size: 9.5, color: [0.7, 0.45, 0] });
    for (const s of b.sections) {
      w.ensure(50);
      w.y -= 4;
      w.text(`${s.title}  [${STATUS_LABEL[s.status]}]`, { size: 10.5, bold: true, color: STATUS_COLOR[s.status] });
      for (const i of s.items) {
        w.text(`${STATUS_LABEL[i.status]}: ${i.title}`, { size: 9.5, bold: true, indent: 10 });
        w.text(i.detail, { size: 9, indent: 10, color: [0.3, 0.35, 0.43] });
        if (i.link) w.text(`${i.link.label}: ${i.link.href}`, { size: 8.5, indent: 10, color: [0.16, 0.4, 0.94] });
      }
    }
    w.heading("Data sources");
    for (const s of b.sources) w.text(`${s.name} — ${s.mode === "unavailable" ? "not connected" : s.mode}${s.retrievedAt ? `, retrieved ${formatUkTime(s.retrievedAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} UK` : ""}${s.licence && s.licence !== "–" ? ` (${s.licence})` : ""}`, { size: 9 });
  } else if (input.mission) {
    w.heading("Flight check");
    w.text("No flight check has been run for this mission. Run one in FlightDesk before flying.", { size: 10, color: [0.7, 0.45, 0] });
  }

  if (input.mission?.checklist.length) {
    w.heading("Checklist");
    for (const i of input.mission.checklist) w.text(`[${i.done ? "x" : "  "}]  ${i.text}`, { size: 10 });
  }

  w.rule();
  w.text("You are responsible for every flight. A briefing that shows no restriction does not mean you are authorised to fly. Check official sources (NATS AIS, CAA Drone and Model Aircraft Code) and conditions on site.", { size: 8.5, color: [0.38, 0.43, 0.52] });
  return doc.save();
}
