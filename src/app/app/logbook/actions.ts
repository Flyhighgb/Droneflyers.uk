"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/workspace";
import { formObject, optNumber, optText, uuid } from "@/lib/validation/common";
import { fieldErrors, type FormState } from "@/lib/validation/auth";

const DEMO: FormState = { error: "Changes can't be saved in the demo workspace." };

const flightSchema = z
  .object({
    drone_id: z.string().transform((v) => (v === "" ? null : v)).pipe(uuid.nullable()),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date."),
    time: z.string().regex(/^\d{2}:\d{2}$/, "Enter the take-off time."),
    hours: optNumber(0, 23, "Hours"),
    minutes: optNumber(0, 59, "Minutes"),
    location_label: optText(160),
    latitude: optNumber(-90, 90, "Latitude"),
    longitude: optNumber(-180, 180, "Longitude"),
    purpose: optText(120),
    pilot_name: optText(120),
    weather_summary: optText(500),
    notes: optText(4000),
    tz_offset: z.coerce.number().int().min(-840).max(840).default(0),
  })
  .superRefine((v, ctx) => {
    const total = (v.hours ?? 0) * 60 + (v.minutes ?? 0);
    if (total < 1) ctx.addIssue({ code: "custom", path: ["minutes"], message: "Enter a flight duration of at least 1 minute." });
    const started = new Date(`${v.date}T${v.time}:00Z`).getTime() + v.tz_offset * 60_000;
    if (started > Date.now() + 5 * 60_000) ctx.addIssue({ code: "custom", path: ["date"], message: "Flights can't be logged in the future. Plan it as a mission instead." });
  });

export async function saveFlight(_: FormState, formData: FormData): Promise<FormState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return DEMO;
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { error: "Your workspace isn't set up." };
  const raw = formObject(formData);
  const parsed = flightSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: raw };
  const d = parsed.data;
  // The browser sends its UTC offset so the entered local time is stored correctly.
  const started = new Date(new Date(`${d.date}T${d.time}:00Z`).getTime() + d.tz_offset * 60_000).toISOString();
  const row = {
    drone_id: d.drone_id,
    started_at: started,
    duration_min: (d.hours ?? 0) * 60 + (d.minutes ?? 0),
    location_label: d.location_label,
    latitude: d.latitude,
    longitude: d.longitude,
    purpose: d.purpose,
    pilot_name: d.pilot_name,
    weather_summary: d.weather_summary,
    notes: d.notes,
  };

  const id = raw.id ? uuid.safeParse(raw.id) : null;
  if (id && !id.success) return { error: "Invalid flight." };
  const { error } = id?.data
    ? await supabase.from("flight_logs").update(row).eq("id", id.data).eq("organisation_id", ws.organisation.id)
    : await supabase.from("flight_logs").insert({ ...row, organisation_id: ws.organisation.id, created_by: ws.user.id, pilot_id: ws.user.id });
  if (error) return { error: "We couldn't save the flight. Please try again.", values: raw };

  revalidatePath("/app/logbook");
  revalidatePath("/app");
  redirect(`/app/logbook?saved=${id?.data ? "updated" : "added"}`);
}

export async function deleteFlight(id: string): Promise<{ ok: boolean; error?: string }> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { ok: false, error: DEMO.error };
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid flight." };
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { ok: false };
  const { error } = await supabase.from("flight_logs").delete().eq("id", id).eq("organisation_id", ws.organisation.id);
  revalidatePath("/app/logbook");
  revalidatePath("/app");
  return error ? { ok: false, error: "We couldn't delete the flight." } : { ok: true };
}
