import type { Mission } from "@/lib/supabase/types";
import { STARTER_CHECKLIST, parseChecklist } from "@/lib/missions";
import { utcToZoned } from "@/lib/time";
import type { MissionFormValues } from "./mission-form";

export function formValues(m?: Mission | null): MissionFormValues {
  if (!m)
    return { name: "", status: "planned", date: "", time: "", duration: "30", max_height_m: "60", drone_id: "", location: null, objectives: "", notes: "", checklist: STARTER_CHECKLIST.join("\n"), job_id: "" };
  const when = m.scheduled_start ? utcToZoned(new Date(m.scheduled_start)) : null;
  return {
    id: m.id,
    name: m.name,
    status: m.status === "draft" ? "draft" : "planned",
    date: when?.date ?? "",
    time: when?.time ?? "",
    duration: m.expected_duration_min?.toString() ?? "",
    max_height_m: m.max_height_m?.toString() ?? "",
    drone_id: m.drone_id ?? "",
    location: m.latitude != null && m.longitude != null ? { lat: m.latitude, lon: m.longitude, label: m.location_label ?? "Mission location" } : null,
    objectives: m.objectives ?? "",
    notes: m.notes ?? "",
    checklist: parseChecklist(m.checklist).map((i) => i.text).join("\n"),
    job_id: m.job_id ?? "",
  };
}
