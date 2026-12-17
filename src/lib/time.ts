/** Time-zone helpers. Flight times in FlightDesk are entered as UK local time. */
export const UK_TZ = "Europe/London";

function offsetMs(utcMs: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** "2026-12-18" + "14:30" in the given zone → Date (UTC instant). */
export function zonedToUtc(date: string, time: string, timeZone = UK_TZ): Date {
  const naive = Date.parse(`${date}T${time}:00Z`);
  let utc = naive - offsetMs(naive, timeZone);
  utc = naive - offsetMs(utc, timeZone); // second pass handles DST boundaries
  return new Date(utc);
}

/** UTC instant → { date: "YYYY-MM-DD", time: "HH:MM" } in the zone. */
export function utcToZoned(at: Date, timeZone = UK_TZ) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const p = Object.fromEntries(f.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

export function formatUkTime(at: Date | string | null | undefined, opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" }) {
  if (!at) return "–";
  return new Date(at).toLocaleString("en-GB", { timeZone: UK_TZ, ...opts });
}

export function todayUk() {
  return utcToZoned(new Date()).date;
}

/** Midday UTC of a calendar date — a stable anchor for daily calculations. */
export function middayUtc(date: string) {
  return new Date(`${date}T12:00:00Z`);
}

/** The start of the next whole hour, in UK local date/time. */
export function nextHourUk() {
  return utcToZoned(new Date(Math.ceil(Date.now() / 3_600_000) * 3_600_000));
}

/** Current time in ms (wrapped so server components can read the clock explicitly). */
export function nowMs() {
  return Date.now();
}

/** Parses a Postgres interval as returned by PostgREST ("28 days", "03:00:00", "2 days 04:00:00") into milliseconds. */
export function parseIntervalMs(v: string | null | undefined) {
  if (!v) return null;
  let ms = 0;
  const days = v.match(/(-?\d+)\s+days?/);
  if (days) ms += Number(days[1]) * 86_400_000;
  const mons = v.match(/(-?\d+)\s+mons?/);
  if (mons) ms += Number(mons[1]) * 30 * 86_400_000;
  const hms = v.match(/(-?\d+):(\d{2}):(\d{2})/);
  if (hms) ms += (Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3])) * 1000;
  return days || mons || hms ? ms : null;
}
