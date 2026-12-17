import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { FlightLog } from "@/lib/supabase/types";
import { formatDuration } from "@/lib/utils";

type Ctx = { flights: FlightLog[]; droneNames: Map<string, string>; pilot: string; flyerId?: string | null; operatorId?: string | null; filterNote?: string };

export function csvCell(v: unknown) {
  let s = v == null ? "" : String(v);
  // Neutralise spreadsheet formula injection.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function logbookCsv({ flights, droneNames }: Ctx) {
  const header = ["Date", "Take-off time (UK)", "Duration (min)", "Aircraft", "Location", "Latitude", "Longitude", "Purpose", "Pilot", "Weather", "Notes"];
  const rows = flights.map((f) => {
    const d = new Date(f.started_at);
    return [
      d.toLocaleDateString("en-CA", { timeZone: "Europe/London" }),
      d.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }),
      f.duration_min,
      f.drone_id ? (droneNames.get(f.drone_id) ?? "") : "",
      f.location_label,
      f.latitude,
      f.longitude,
      f.purpose,
      f.pilot_name,
      f.weather_summary,
      f.notes,
    ];
  });
  return "\uFEFF" + [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Standard PDF fonts only cover WinAnsi; replace anything else. */
export function safe(text: string, font: PDFFont) {
  return [...text]
    .map((ch) => {
      try {
        font.encodeText(ch);
        return ch;
      } catch {
        return "?";
      }
    })
    .join("");
}

function fit(text: string, font: PDFFont, size: number, width: number) {
  let t = safe(text, font);
  if (font.widthOfTextAtSize(t, size) <= width) return t;
  while (t.length > 1 && font.widthOfTextAtSize(t + "...", size) > width) t = t.slice(0, -1);
  return t + "...";
}

export async function logbookPdf(ctx: Ctx) {
  const doc = await PDFDocument.create();
  doc.setTitle("Flight logbook");
  doc.setCreator("DroneFlyers FlightDesk");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.38, 0.43, 0.52);
  const line = rgb(0.86, 0.89, 0.93);
  const brand = rgb(0.16, 0.4, 0.94);
  const W = 841.89;
  const H = 595.28;
  const M = 40; // A4 landscape
  const cols = [
    { k: "Date", w: 70 },
    { k: "Time", w: 42 },
    { k: "Duration", w: 56 },
    { k: "Aircraft", w: 130 },
    { k: "Location", w: 160 },
    { k: "Purpose", w: 80 },
    { k: "Pilot", w: 95 },
    { k: "Notes", w: W - 2 * M - 633 },
  ];
  const total = ctx.flights.reduce((s, f) => s + f.duration_min, 0);
  let page = doc.addPage([W, H]);
  let y = H - M;
  let pageNo = 1;

  const footer = () => {
    page.drawText(safe(`Generated ${new Date().toLocaleString("en-GB", { timeZone: "Europe/London" })} by DroneFlyers FlightDesk - Page ${pageNo}`, font), { x: M, y: 22, size: 8, font, color: muted });
  };
  const header = () => {
    let x = M;
    page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 20, color: rgb(0.95, 0.96, 0.98) });
    for (const c of cols) {
      page.drawText(c.k, { x: x + 4, y, size: 8.5, font: bold, color: muted });
      x += c.w;
    }
    y -= 22;
  };

  page.drawText("Flight logbook", { x: M, y, size: 20, font: bold, color: ink });
  page.drawText("DroneFlyers FlightDesk", { x: W - M - bold.widthOfTextAtSize("DroneFlyers FlightDesk", 10), y: y + 6, size: 10, font: bold, color: brand });
  y -= 22;
  const meta = [`Pilot: ${ctx.pilot}`, ctx.flyerId ? `Flyer ID: ${ctx.flyerId}` : null, ctx.operatorId ? `Operator ID: ${ctx.operatorId}` : null, ctx.filterNote]
    .filter(Boolean)
    .join("    |    ");
  page.drawText(safe(meta, font), { x: M, y, size: 9.5, font, color: muted });
  y -= 26;
  const stats = [
    ["Flights", String(ctx.flights.length)],
    ["Total flight time", formatDuration(total)],
    ["Average flight", formatDuration(ctx.flights.length ? total / ctx.flights.length : 0)],
  ];
  stats.forEach(([k, v], i) => {
    const x = M + i * 170;
    page.drawText(k, { x, y, size: 8.5, font, color: muted });
    page.drawText(v, { x, y: y - 16, size: 14, font: bold, color: ink });
  });
  y -= 44;
  header();

  for (const f of ctx.flights) {
    if (y < 50) {
      footer();
      page = doc.addPage([W, H]);
      pageNo++;
      y = H - M;
      header();
    }
    const d = new Date(f.started_at);
    const values = [
      d.toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "2-digit", month: "short", year: "numeric" }),
      d.toLocaleTimeString("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" }),
      formatDuration(f.duration_min),
      f.drone_id ? (ctx.droneNames.get(f.drone_id) ?? "") : "",
      f.location_label ?? "",
      f.purpose ?? "",
      f.pilot_name ?? "",
      (f.notes ?? "").replace(/\s+/g, " "),
    ];
    let x = M;
    values.forEach((val, i) => {
      page.drawText(fit(val, font, 8.5, cols[i].w - 8), { x: x + 4, y, size: 8.5, font, color: ink });
      x += cols[i].w;
    });
    page.drawLine({ start: { x: M, y: y - 6 }, end: { x: W - M, y: y - 6 }, thickness: 0.5, color: line });
    y -= 18;
  }
  if (ctx.flights.length === 0) page.drawText("No flights in this period.", { x: M + 4, y, size: 10, font, color: muted });
  footer();
  return doc.save();
}
