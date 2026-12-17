import type { MaintenanceKind, MaintenanceRecord } from "@/lib/supabase/types";
import { daysBetween } from "@/lib/batteries";

export const MAINTENANCE_KINDS: { value: MaintenanceKind; label: string }[] = [
  { value: "inspection", label: "Inspection" },
  { value: "propeller_replacement", label: "Propeller replacement" },
  { value: "battery_replacement", label: "Battery replacement" },
  { value: "repair", label: "Repair" },
  { value: "firmware_update", label: "Firmware update" },
  { value: "calibration", label: "Calibration" },
  { value: "equipment_issue", label: "Equipment issue" },
  { value: "other", label: "Other" },
];

export const kindLabel = (k: MaintenanceKind) => MAINTENANCE_KINDS.find((x) => x.value === k)?.label ?? "Other";

export type DueState = "done" | "overdue" | "due_soon" | "scheduled" | "logged";

/** Where a maintenance record stands, based only on the dates the user entered. */
export function dueState(r: Pick<MaintenanceRecord, "completed" | "due_on">, today: string, soonDays = 7): DueState {
  if (r.completed) return "done";
  if (!r.due_on) return "logged";
  const d = daysBetween(today, r.due_on);
  if (d < 0) return "overdue";
  if (d <= soonDays) return "due_soon";
  return "scheduled";
}

export const DUE_META: Record<DueState, { label: string; tone: "ok" | "danger" | "caution" | "brand" | "neutral" }> = {
  done: { label: "Done", tone: "ok" },
  overdue: { label: "Overdue", tone: "danger" },
  due_soon: { label: "Due soon", tone: "caution" },
  scheduled: { label: "Scheduled", tone: "brand" },
  logged: { label: "Open", tone: "neutral" },
};

export function formatPence(p: number | null | undefined) {
  if (p == null) return null;
  return new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(p / 100);
}

/** "12.50" / "12" / "£1,200" → pence. Empty → null. Invalid → NaN. */
export function parsePounds(v: string): number | null {
  const s = v.replace(/[£,\s]/g, "");
  if (s === "") return null;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return Number.NaN;
  return Math.round(Number(s) * 100);
}
