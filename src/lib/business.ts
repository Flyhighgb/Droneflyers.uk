import type { JobStatus } from "@/lib/supabase/types";

export const JOB_STATUSES: { value: JobStatus; label: string; tone: "neutral" | "brand" | "cyan" | "caution" | "ok" | "danger" }[] = [
  { value: "enquiry", label: "Enquiry", tone: "neutral" },
  { value: "quoted", label: "Quoted", tone: "cyan" },
  { value: "scheduled", label: "Scheduled", tone: "brand" },
  { value: "in_progress", label: "In progress", tone: "caution" },
  { value: "completed", label: "Completed", tone: "ok" },
  { value: "cancelled", label: "Cancelled", tone: "danger" },
];

export const jobStatusMeta = (s: JobStatus) => JOB_STATUSES.find((x) => x.value === s) ?? JOB_STATUSES[0];

/** Statuses that need a date before they make sense. */
export const NEEDS_DATE: JobStatus[] = ["scheduled", "in_progress"];

export function customerAddress(c: { address_line1: string | null; address_line2: string | null; town: string | null; postcode: string | null }) {
  return [c.address_line1, c.address_line2, c.town, c.postcode].filter(Boolean).join(", ");
}

export function fileSize(bytes: number | null | undefined) {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const UPLOAD_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/tiff": "tif",
  "text/csv": "csv",
  "text/plain": "txt",
  "application/zip": "zip",
  "video/mp4": "mp4",
  "application/vnd.google-earth.kml+xml": "kml",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
};
export const MAX_UPLOAD = 50 * 1024 * 1024;
