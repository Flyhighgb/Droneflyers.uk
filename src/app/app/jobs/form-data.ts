import "server-only";
import type { Job } from "@/lib/supabase/types";
import type { Workspace } from "@/lib/workspace";
import { listCustomerOptions } from "@/lib/data/business";
import { listDroneOptions } from "@/lib/data/drones";
import { listLocations } from "@/lib/data/locations";
import { utcToZoned } from "@/lib/time";
import type { JobFormValues } from "./job-form";

export async function jobFormData(ws: Workspace) {
  const [customers, drones, locs] = await Promise.all([listCustomerOptions(ws), listDroneOptions(ws), listLocations(ws)]);
  return { customers, drones: drones.map((d) => ({ id: d.id, name: d.name })), saved: locs.locations, canSave: locs.canSave, limitNote: locs.limitNote };
}

export function jobValues(j?: Job | null, customerId = ""): JobFormValues {
  if (!j) return { title: "", customer_id: customerId, status: "enquiry", start_date: "", start_time: "", end_date: "", end_time: "", location: null, drone_ids: [], requirements: "", notes: "", quote: "" };
  const s = j.scheduled_start ? utcToZoned(new Date(j.scheduled_start)) : null;
  const e = j.scheduled_end ? utcToZoned(new Date(j.scheduled_end)) : null;
  return {
    id: j.id,
    title: j.title,
    customer_id: j.customer_id ?? "",
    status: j.status,
    start_date: s?.date ?? "",
    start_time: s?.time ?? "",
    end_date: e?.date ?? "",
    end_time: e?.time ?? "",
    location: j.latitude != null && j.longitude != null ? { lat: j.latitude, lon: j.longitude, label: j.location_label ?? "Job location" } : null,
    drone_ids: j.drone_ids,
    requirements: j.requirements ?? "",
    notes: j.notes ?? "",
    quote: j.quote_pence != null ? (j.quote_pence / 100).toFixed(2) : "",
  };
}
