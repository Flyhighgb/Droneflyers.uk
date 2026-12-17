import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { siteConfig } from "@/lib/env";

/**
 * Email over plain SMTP (nodemailer, MIT licence), so any provider works:
 * a self-hosted mail server, Amazon SES, Brevo's free tier, or the local
 * Supabase mail catcher in development. Nothing is sent unless SMTP is set.
 *
 *   SMTP_URL=smtps://user:pass@smtp.example.com:465   (or SMTP_HOST/PORT/USER/PASS)
 *   EMAIL_FROM="DroneFlyers FlightDesk <alerts@droneflyers.uk>"
 */
let transport: Transporter | null = null;

export function emailConfigured() {
  return Boolean((process.env.SMTP_URL || process.env.SMTP_HOST) && process.env.EMAIL_FROM);
}

function getTransport() {
  if (!emailConfigured()) return null;
  if (!transport) {
    transport = process.env.SMTP_URL
      ? nodemailer.createTransport(process.env.SMTP_URL)
      : nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT ?? 587),
          secure: process.env.SMTP_SECURE === "true" || process.env.SMTP_PORT === "465",
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
        });
  }
  return transport;
}

export type Email = { to: string; subject: string; text: string; html: string };

export async function sendEmail(mail: Email) {
  const t = getTransport();
  if (!t) return { ok: false as const, error: "Email is not configured." };
  try {
    await t.sendMail({ from: process.env.EMAIL_FROM, ...mail, headers: { "X-Auto-Response-Suppress": "All" } });
    return { ok: true as const };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : String(e) };
  }
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export type ReminderItem = { title: string; body: string | null; href: string | null };

/** One digest email per user per run, listing each reminder with a link. */
export function reminderEmail(name: string | null, items: ReminderItem[]): Omit<Email, "to"> {
  const base = siteConfig.url;
  const subject = items.length === 1 ? `FlightDesk: ${items[0].title}` : `FlightDesk: ${items.length} reminders`;
  const greet = name ? `Hi ${name.split(" ")[0]},` : "Hi,";
  const text = [
    greet,
    "",
    ...items.flatMap((i) => [`• ${i.title}`, ...(i.body ? [`  ${i.body}`] : []), ...(i.href ? [`  ${base}${i.href}`] : []), ""]),
    "These reminders come from the records and dates you entered in FlightDesk.",
    `Change which emails you get: ${base}/app/settings#notifications`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6fa;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#111827">
<div style="max-width:560px;margin:0 auto;padding:28px 20px">
<p style="font-weight:600;font-size:15px;margin:0 0 18px">DroneFlyers FlightDesk</p>
<div style="background:#fff;border:1px solid #e5e7eb;border-radius:12px;padding:22px">
<p style="margin:0 0 14px;font-size:14px">${escapeHtml(greet)}</p>
${items
  .map(
    (i) => `<div style="border-top:1px solid #f0f1f4;padding:12px 0">
<p style="margin:0;font-weight:600;font-size:14px">${escapeHtml(i.title)}</p>
${i.body ? `<p style="margin:4px 0 0;font-size:13.5px;color:#4b5563">${escapeHtml(i.body)}</p>` : ""}
${i.href ? `<p style="margin:6px 0 0;font-size:13px"><a href="${escapeHtml(base + i.href)}" style="color:#2f6bff">Open in FlightDesk</a></p>` : ""}
</div>`,
  )
  .join("")}
</div>
<p style="font-size:12px;color:#6b7280;margin:16px 4px 0">These reminders come from the records and dates you entered in FlightDesk. <a href="${escapeHtml(base)}/app/settings#notifications" style="color:#6b7280">Change which emails you get</a>.</p>
</div></body></html>`;
  return { subject, text, html };
}
