"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, type Workspace } from "@/lib/workspace";
import { hasFeature } from "@/lib/plans";
import { formObject, optNumber, optText, uuid } from "@/lib/validation/common";
import { zonedToUtc } from "@/lib/time";
import { checklistFromText, parseChecklist } from "@/lib/missions";
import { runFlightCheck } from "@/lib/flight-check";
import { rateLimit } from "@/lib/rate-limit";
import type { FormState } from "@/lib/validation/auth";

type Result = { error?: string };

const schema = z
  .object({
    id: z.string().optional(),
    name: z.string().trim().min(1, "Give the mission a name.").max(140, "Use 140 characters or fewer."),
    status: z.enum(["draft", "planned"]),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.").or(z.literal("")),
    time: z.string().regex(/^\d{2}:\d{2}$/, "Choose a time.").or(z.literal("")),
    duration: optNumber(1, 1439, "Duration"),
    max_height_m: optNumber(1, 1000, "Maximum height"),
    drone_id: z.string().regex(/^[0-9a-f-]{36}$/i).or(z.literal("")),
    lat: z.union([z.literal(""), z.coerce.number().min(-90).max(90)]),
    lon: z.union([z.literal(""), z.coerce.number().min(-180).max(180)]),
    location_label: optText(120),
    objectives: optText(2000),
    notes: optText(4000),
    checklist: z.string().max(12000, "The checklist is too long."),
    job_id: z.string().regex(/^[0-9a-f-]{36}$/i).or(z.literal("")).default(""),
  })
  .superRefine((v, ctx) => {
    if (v.status === "planned") {
      if (!v.date) ctx.addIssue({ code: "custom", path: ["date"], message: "A planned mission needs a date." });
      if (!v.time) ctx.addIssue({ code: "custom", path: ["time"], message: "A planned mission needs a time." });
      if (v.lat === "" || v.lon === "") ctx.addIssue({ code: "custom", path: ["location"], message: "A planned mission needs a location." });
    }
    if ((v.date && !v.time) || (!v.date && v.time)) ctx.addIssue({ code: "custom", path: [v.date ? "time" : "date"], message: "Enter both a date and a time, or neither." });
  });

async function writable(ws: Workspace): Promise<string | null> {
  if (ws.mode === "demo") return "Saving is disabled in the demo workspace.";
  if (!ws.organisation) return "Your workspace isn't set up yet.";
  if (!hasFeature(ws.tier, "missions")) return "The mission planner is part of FlightDesk Pro.";
  if (ws.organisation.role === "viewer") return "Viewers can't change missions in this workspace.";
  return null;
}

export async function saveMission(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const ws = await getWorkspace();
  const blocked = await writable(ws);
  if (blocked) return { error: blocked, values: raw };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (fieldErrors[String(i.path[0] ?? "form")] ??= []).push(i.message);
    return { fieldErrors, values: raw };
  }
  const v = parsed.data;
  const supabase = (await createClient())!;
  let previous: ReturnType<typeof parseChecklist> = [];
  if (v.id) {
    if (!uuid.safeParse(v.id).success) return { error: "Invalid mission.", values: raw };
    const { data } = await supabase.from("missions").select("checklist").eq("id", v.id).eq("organisation_id", ws.organisation!.id).maybeSingle();
    if (!data) return { error: "That mission no longer exists.", values: raw };
    previous = parseChecklist(data.checklist);
  }
  const row = {
    name: v.name,
    status: v.status,
    scheduled_start: v.date && v.time ? zonedToUtc(v.date, v.time).toISOString() : null,
    expected_duration_min: v.duration,
    max_height_m: v.max_height_m,
    drone_id: v.drone_id || null,
    latitude: v.lat === "" ? null : v.lat,
    longitude: v.lon === "" ? null : v.lon,
    location_label: v.lat === "" ? null : v.location_label,
    objectives: v.objectives,
    notes: v.notes,
    checklist: checklistFromText(v.checklist, previous),
    job_id: null as string | null,
  };
  if (v.job_id) {
    // Linking to a Business Hub job: the job must be in this workspace.
    const { data: job } = await supabase.from("jobs").select("id").eq("id", v.job_id).eq("organisation_id", ws.organisation!.id).maybeSingle();
    if (!job) return { error: "That job couldn't be found.", values: raw };
    row.job_id = job.id;
  }
  let id = v.id;
  if (id) {
    const { error } = await supabase.from("missions").update(row).eq("id", id).eq("organisation_id", ws.organisation!.id);
    if (error) return { error: "We couldn't save the mission.", values: raw };
  } else {
    const { data, error } = await supabase
      .from("missions")
      .insert({ ...row, organisation_id: ws.organisation!.id, created_by: ws.user.id, pilot_id: ws.user.id })
      .select("id")
      .single();
    if (error || !data) return { error: error?.code === "42501" ? "The mission planner is part of FlightDesk Pro." : "We couldn't create the mission.", values: raw };
    id = data.id;
  }
  revalidatePath("/app", "layout");
  redirect(`/app/missions/${id}?saved=1`);
}

export async function toggleChecklistItem(missionId: string, itemId: string, done: boolean): Promise<Result> {
  const ws = await getWorkspace();
  const blocked = await writable(ws);
  if (blocked) return { error: blocked };
  if (!uuid.safeParse(missionId).success) return { error: "Invalid mission." };
  const supabase = (await createClient())!;
  const { data } = await supabase.from("missions").select("checklist").eq("id", missionId).eq("organisation_id", ws.organisation!.id).maybeSingle();
  if (!data) return { error: "That mission no longer exists." };
  const list = parseChecklist(data.checklist).map((i) => (i.id === itemId ? { ...i, done, done_at: done ? new Date().toISOString() : null } : i));
  const { error } = await supabase.from("missions").update({ checklist: list }).eq("id", missionId).eq("organisation_id", ws.organisation!.id);
  if (error) return { error: "We couldn't update the checklist." };
  revalidatePath(`/app/missions/${missionId}`);
  return {};
}

export async function setMissionStatus(missionId: string, status: "planned" | "cancelled" | "draft"): Promise<Result> {
  const ws = await getWorkspace();
  const blocked = await writable(ws);
  if (blocked) return { error: blocked };
  if (!uuid.safeParse(missionId).success) return { error: "Invalid mission." };
  const supabase = (await createClient())!;
  if (status === "planned") {
    const { data } = await supabase.from("missions").select("scheduled_start, latitude").eq("id", missionId).maybeSingle();
    if (!data?.scheduled_start || data.latitude == null) return { error: "Add a date, time and location before planning this mission." };
  }
  const { error } = await supabase.from("missions").update({ status }).eq("id", missionId).eq("organisation_id", ws.organisation!.id);
  if (error) return { error: "We couldn't update the mission." };
  revalidatePath("/app", "layout");
  return {};
}

export async function deleteMission(missionId: string): Promise<Result> {
  const ws = await getWorkspace();
  const blocked = await writable(ws);
  if (blocked) return { error: blocked };
  if (!uuid.safeParse(missionId).success) return { error: "Invalid mission." };
  const supabase = (await createClient())!;
  const { error } = await supabase.from("missions").delete().eq("id", missionId).eq("organisation_id", ws.organisation!.id);
  if (error) return { error: "We couldn't delete the mission." };
  revalidatePath("/app", "layout");
  redirect("/app/missions?deleted=1");
}

/** Marks the mission completed and creates a logbook entry to review. */
export async function completeMission(missionId: string): Promise<Result> {
  const ws = await getWorkspace();
  const blocked = await writable(ws);
  if (blocked) return { error: blocked };
  if (!uuid.safeParse(missionId).success) return { error: "Invalid mission." };
  const supabase = (await createClient())!;
  const { data: m } = await supabase.from("missions").select("*").eq("id", missionId).eq("organisation_id", ws.organisation!.id).maybeSingle();
  if (!m) return { error: "That mission no longer exists." };
  if (m.status === "completed") return { error: "This mission is already completed." };
  if (!m.scheduled_start || Date.parse(m.scheduled_start) > Date.now()) return { error: "You can complete a mission once its scheduled time has passed." };
  const { data: log, error } = await supabase
    .from("flight_logs")
    .insert({
      organisation_id: m.organisation_id,
      created_by: ws.user.id,
      drone_id: m.drone_id,
      mission_id: m.id,
      pilot_id: ws.user.id,
      pilot_name: ws.user.name,
      started_at: m.scheduled_start,
      duration_min: m.expected_duration_min ?? 15,
      location_label: m.location_label,
      latitude: m.latitude,
      longitude: m.longitude,
      notes: `From mission: ${m.name}`,
    })
    .select("id")
    .single();
  if (error || !log) return { error: "We couldn't create the logbook entry." };
  await supabase.from("missions").update({ status: "completed" }).eq("id", m.id);
  revalidatePath("/app", "layout");
  redirect(`/app/logbook/${log.id}/edit?from=mission`);
}

/** Runs a flight check for the mission's location, time, aircraft and height, and records it against the mission. */
export async function checkMission(missionId: string): Promise<Result> {
  const ws = await getWorkspace();
  const blocked = await writable(ws);
  if (blocked) return { error: blocked };
  if (!uuid.safeParse(missionId).success) return { error: "Invalid mission." };
  if (!rateLimit(`check:${ws.user.id}`, 30, 60_000).ok) return { error: "Too many checks in a short time. Please wait a minute." };
  const supabase = (await createClient())!;
  const { data: m } = await supabase.from("missions").select("*").eq("id", missionId).eq("organisation_id", ws.organisation!.id).maybeSingle();
  if (!m) return { error: "That mission no longer exists." };
  if (m.latitude == null || m.longitude == null || !m.scheduled_start) return { error: "Add a location, date and time to the mission first." };
  const height = m.max_height_m ?? 120;
  const briefing = await runFlightCheck(ws, {
    lat: m.latitude,
    lon: m.longitude,
    label: m.location_label ?? m.name,
    plannedStart: new Date(m.scheduled_start),
    heightM: height,
    droneId: m.drone_id,
    durationMin: m.expected_duration_min,
  });
  const { error } = await supabase.from("flight_checks").insert({
    organisation_id: m.organisation_id,
    created_by: ws.user.id,
    mission_id: m.id,
    drone_id: briefing.aircraft?.id ?? null,
    latitude: m.latitude,
    longitude: m.longitude,
    location_label: m.location_label ?? m.name,
    planned_start: m.scheduled_start,
    planned_height_m: height,
    outcome: briefing.outcome,
    data_mode: briefing.dataMode,
    sources: briefing.sources,
    findings: { version: 1, headline: briefing.headline, sections: briefing.sections, aircraft: briefing.aircraft },
    warnings: briefing.warnings,
    weather: briefing.weather,
  });
  if (error) return { error: "We couldn't record the check." };
  revalidatePath(`/app/missions/${missionId}`);
  return {};
}
