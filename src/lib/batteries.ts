import type { Battery, BatteryCondition } from "@/lib/supabase/types";

/**
 * Battery records are entered by the pilot. FlightDesk has no hardware
 * integration and never reads battery telemetry; every number here is
 * whatever the user recorded.
 */
export const CONDITIONS: { value: BatteryCondition; label: string; tone: "ok" | "brand" | "caution" | "danger" | "neutral" }[] = [
  { value: "excellent", label: "Excellent", tone: "ok" },
  { value: "good", label: "Good", tone: "brand" },
  { value: "fair", label: "Fair", tone: "caution" },
  { value: "poor", label: "Poor", tone: "danger" },
  { value: "retired", label: "Retired", tone: "neutral" },
];

export function conditionMeta(c: BatteryCondition) {
  return CONDITIONS.find((x) => x.value === c) ?? CONDITIONS[1];
}

export type BatteryAttention = { kind: "cycles" | "check_due" | "check_overdue" | "condition"; message: string };

/** Reasons a battery needs attention, from the user's own records and thresholds only. */
export function batteryAttention(
  b: Pick<Battery, "condition" | "charge_cycles" | "cycle_alert_at" | "next_check_on">,
  today: string,
  soonDays = 7,
): BatteryAttention[] {
  if (b.condition === "retired") return [];
  const out: BatteryAttention[] = [];
  if (b.cycle_alert_at != null && b.charge_cycles >= b.cycle_alert_at)
    out.push({ kind: "cycles", message: `Recorded at ${b.charge_cycles} cycles; your reminder is set at ${b.cycle_alert_at}.` });
  if (b.next_check_on) {
    const days = daysBetween(today, b.next_check_on);
    if (days < 0) out.push({ kind: "check_overdue", message: `Check was due ${fmtDay(b.next_check_on)}.` });
    else if (days <= soonDays) out.push({ kind: "check_due", message: `Check due ${days === 0 ? "today" : fmtDay(b.next_check_on)}.` });
  }
  if (b.condition === "poor") out.push({ kind: "condition", message: "You've recorded its condition as poor." });
  return out;
}

export type BatteryStats = {
  total: number;
  inService: number;
  retired: number;
  averageCycles: number | null;
  highestCycles: { label: string; cycles: number } | null;
  needsAttention: number;
  byCondition: Record<BatteryCondition, number>;
};

export function batteryStats(list: Pick<Battery, "label" | "condition" | "charge_cycles" | "cycle_alert_at" | "next_check_on">[], today: string): BatteryStats {
  const inService = list.filter((b) => b.condition !== "retired");
  const byCondition = { excellent: 0, good: 0, fair: 0, poor: 0, retired: 0 } as Record<BatteryCondition, number>;
  for (const b of list) byCondition[b.condition]++;
  const top = [...inService].sort((a, b) => b.charge_cycles - a.charge_cycles)[0];
  return {
    total: list.length,
    inService: inService.length,
    retired: list.length - inService.length,
    averageCycles: inService.length ? Math.round(inService.reduce((s, b) => s + b.charge_cycles, 0) / inService.length) : null,
    highestCycles: top ? { label: top.label, cycles: top.charge_cycles } : null,
    needsAttention: inService.filter((b) => batteryAttention(b, today).length > 0).length,
    byCondition,
  };
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
}

export function fmtDay(d: string | null | undefined) {
  if (!d) return "";
  return new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
