"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/workspace";
import { runFlightCheck } from "@/lib/flight-check";
import { formObject } from "@/lib/validation/common";
import { zonedToUtc } from "@/lib/time";
import { rateLimit } from "@/lib/rate-limit";

export type CheckState = { error?: string; fieldErrors?: Record<string, string[]> };

const schema = z.object({
  lat: z.coerce.number({ error: "Choose a location." }).min(-90).max(90),
  lon: z.coerce.number({ error: "Choose a location." }).min(-180).max(180),
  label: z.string().trim().min(1, "Choose a location.").max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Choose a time."),
  height: z.coerce.number({ error: "Enter a height." }).int("Use whole metres.").min(1, "Enter a height of at least 1 m.").max(1000, "Enter a height up to 1000 m."),
  drone: z.string().regex(/^[0-9a-z-]{1,36}$/i).or(z.literal("")).default(""),
});

export async function submitFlightCheck(_: CheckState, fd: FormData): Promise<CheckState> {
  const raw = formObject(fd);
  if (!raw.lat || !raw.lon) return { fieldErrors: { location: ["Choose a location: search, use your location or click the map."] } };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fe: Record<string, string[]> = {};
    for (const i of parsed.error.issues) {
      const k = ["lat", "lon", "label"].includes(String(i.path[0])) ? "location" : String(i.path[0]);
      (fe[k] ??= []).push(i.message);
    }
    return { fieldErrors: fe };
  }
  const v = parsed.data;
  const ws = await getWorkspace();
  const plannedStart = zonedToUtc(v.date, v.time);

  if (ws.mode === "demo") {
    const q = new URLSearchParams({ lat: String(v.lat), lon: String(v.lon), label: v.label, date: v.date, time: v.time, height: String(v.height), run: "1" });
    if (v.drone) q.set("drone", v.drone);
    redirect(`/app/flight-checker?${q}`);
  }

  if (!ws.organisation) return { error: "Your workspace isn't set up yet." };
  if (ws.organisation.role === "viewer") return { error: "Viewers can't run flight checks in this workspace." };
  if (!rateLimit(`check:${ws.user.id}`, 30, 60_000).ok) return { error: "Too many checks in a short time. Please wait a minute." };

  const briefing = await runFlightCheck(ws, { lat: v.lat, lon: v.lon, label: v.label, plannedStart, heightM: v.height, droneId: v.drone || null });
  const supabase = await createClient();
  if (!supabase) return { error: "Service unavailable." };
  const { data, error } = await supabase
    .from("flight_checks")
    .insert({
      organisation_id: ws.organisation.id,
      created_by: ws.user.id,
      drone_id: briefing.aircraft?.id ?? null,
      latitude: v.lat,
      longitude: v.lon,
      location_label: v.label,
      planned_start: plannedStart.toISOString(),
      planned_height_m: v.height,
      outcome: briefing.outcome,
      data_mode: briefing.dataMode,
      sources: briefing.sources,
      findings: { version: 1, headline: briefing.headline, sections: briefing.sections, aircraft: briefing.aircraft },
      warnings: briefing.warnings,
      weather: briefing.weather,
      retrieved_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[flight-check] insert failed", error?.message);
    return { error: "We couldn't record this check. Please try again." };
  }
  revalidatePath("/app/flight-checker");
  redirect(`/app/flight-checker/${data.id}`);
}
