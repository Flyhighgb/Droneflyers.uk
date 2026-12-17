/** Mission helpers shared by server and client. */
export type ChecklistItem = { id: string; text: string; done: boolean; done_at: string | null };

/**
 * A starting point only. It doesn't replace the procedures in your own
 * operations manual or the conditions of any authorisation you hold.
 */
export const STARTER_CHECKLIST = [
  "Run a flight check for the planned time and review the briefing",
  "Permission from the landowner for take-off and landing",
  "Check site rules and local byelaws",
  "Weather checked against the aircraft's limits on the day",
  "Batteries charged (aircraft and controller)",
  "Propellers and airframe inspected",
  "Firmware and maps up to date",
  "Flyer ID and Operator ID current, Operator ID displayed on the aircraft",
  "Emergency and lost-link procedures reviewed",
  "Brief any observers or crew",
];

export function parseChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((i): i is Record<string, unknown> => !!i && typeof i === "object" && typeof (i as { text?: unknown }).text === "string")
    .map((i, n) => ({ id: typeof i.id === "string" ? i.id : `i${n}`, text: String(i.text), done: i.done === true, done_at: typeof i.done_at === "string" ? i.done_at : null }));
}

/** Turn "one item per line" text into checklist items, keeping ticks on unchanged items. */
export function checklistFromText(text: string, previous: ChecklistItem[] = []): ChecklistItem[] {
  const prev = new Map(previous.map((p) => [p.text, p]));
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 50)
    .map((t, n) => {
      const line = t.slice(0, 200);
      const old = prev.get(line);
      return old ?? { id: `i${n}-${Math.abs(hash(line)).toString(36)}`, text: line, done: false, done_at: null };
    });
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

export const MISSION_STATUS = {
  draft: { label: "Draft", tone: "neutral" },
  planned: { label: "Planned", tone: "brand" },
  completed: { label: "Completed", tone: "ok" },
  cancelled: { label: "Cancelled", tone: "neutral" },
} as const;

/** A check older than this before take-off should be repeated. */
export const CHECK_STALE_MS = 6 * 3_600_000;
