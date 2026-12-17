"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formObject, optDate, optText, uuid } from "@/lib/validation/common";
import { issues, writeContext, type WriteContext } from "@/lib/guard";
import { MAINTENANCE_KINDS, parsePounds } from "@/lib/maintenance";
import { addDays } from "@/lib/batteries";
import { todayUk } from "@/lib/time";
import type { FormState } from "@/lib/validation/auth";
import type { MaintenanceKind } from "@/lib/supabase/types";

type Result = { ok?: boolean; error?: string };
const id36 = z.string().regex(/^[0-9a-f-]{36}$/i).or(z.literal("")).default("");

const schema = z
  .object({
    id: z.string().optional(),
    kind: z.enum(MAINTENANCE_KINDS.map((k) => k.value) as [MaintenanceKind, ...MaintenanceKind[]]),
    title: z.string().trim().min(1, "Describe the work.").max(140, "Use 140 characters or fewer."),
    drone_id: id36,
    battery_id: id36,
    state: z.enum(["done", "planned"]),
    performed_on: optDate,
    due_on: optDate,
    repeat_days: z.union([z.literal(""), z.coerce.number().int("Use a whole number of days.").min(1, "Use at least 1 day.").max(3650, "Use 3650 days or fewer.")]).transform((v) => (v === "" ? null : v)),
    cost: z.string().default(""),
    notes: optText(4000),
  })
  .superRefine((v, ctx) => {
    if (v.state === "done" && !v.performed_on) ctx.addIssue({ code: "custom", path: ["performed_on"], message: "Enter the date the work was done." });
    if (v.state === "done" && v.performed_on && v.performed_on > todayUk()) ctx.addIssue({ code: "custom", path: ["performed_on"], message: "Completed work can't be dated in the future." });
    if (v.state === "planned" && !v.due_on) ctx.addIssue({ code: "custom", path: ["due_on"], message: "Enter when it's due." });
    if (Number.isNaN(parsePounds(v.cost))) ctx.addIssue({ code: "custom", path: ["cost"], message: "Enter an amount like 24.99." });
  });

function refresh(id?: string) {
  revalidatePath("/app/maintenance");
  if (id) revalidatePath(`/app/maintenance/${id}`);
  revalidatePath("/app/batteries", "layout");
  revalidatePath("/app/drones", "layout");
  revalidatePath("/app");
}

async function clearReminders(supabase: WriteContext["supabase"], userId: string, id: string) {
  await supabase.from("notifications").delete().eq("user_id", userId).like("dedupe_key", `maint:${id}:%`).is("read_at", null);
}

export async function saveMaintenance(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const ctx = await writeContext("maintenance");
  if ("error" in ctx) return { error: ctx.error, values: raw };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: issues(parsed.error), values: raw };
  const v = parsed.data;
  // Linked aircraft and battery must belong to this workspace.
  for (const [table, val] of [["drones", v.drone_id], ["batteries", v.battery_id]] as const) {
    if (!val) continue;
    const { data } = await ctx.supabase.from(table).select("id").eq("id", val).eq("organisation_id", ctx.org).maybeSingle();
    if (!data) return { error: "Choose an aircraft and battery from your own lists.", values: raw };
  }
  const done = v.state === "done";
  const row = {
    kind: v.kind,
    title: v.title,
    drone_id: v.drone_id || null,
    battery_id: v.battery_id || null,
    completed: done,
    performed_on: done ? v.performed_on : null,
    due_on: done ? null : v.due_on,
    repeat_days: v.repeat_days,
    cost_pence: parsePounds(v.cost),
    notes: v.notes,
  };
  let recordId = v.id;
  if (recordId) {
    if (!uuid.safeParse(recordId).success) return { error: "Invalid record.", values: raw };
    const { data, error } = await ctx.supabase.from("maintenance_records").update(row).eq("id", recordId).eq("organisation_id", ctx.org).select("id").maybeSingle();
    if (error || !data) return { error: "We couldn't save this entry. Please try again.", values: raw };
    await clearReminders(ctx.supabase, ctx.ws.user.id, recordId);
  } else {
    const { data, error } = await ctx.supabase.from("maintenance_records").insert({ ...row, organisation_id: ctx.org, created_by: ctx.ws.user.id }).select("id").single();
    if (error) return { error: "We couldn't save this entry. Please try again.", values: raw };
    recordId = data.id;
  }
  refresh(recordId);
  redirect(`/app/maintenance/${recordId}?saved=1`);
}

/** Mark planned work as done. If it repeats, the next occurrence is scheduled from the completion date. */
export async function completeMaintenance(id: string, performedOn: string): Promise<Result & { nextId?: string }> {
  const ctx = await writeContext("maintenance");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid record." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(performedOn) || performedOn > todayUk()) return { error: "Choose a completion date that isn't in the future." };
  const { data: r } = await ctx.supabase.from("maintenance_records").select("*").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!r) return { error: "That entry no longer exists." };
  if (r.completed) return { error: "This entry is already marked as done." };
  const { error } = await ctx.supabase.from("maintenance_records").update({ completed: true, performed_on: performedOn }).eq("id", id);
  if (error) return { error: "We couldn't update this entry." };
  await clearReminders(ctx.supabase, ctx.ws.user.id, id);
  let nextId: string | undefined;
  if (r.repeat_days) {
    const { data } = await ctx.supabase
      .from("maintenance_records")
      .insert({
        organisation_id: ctx.org, created_by: ctx.ws.user.id, drone_id: r.drone_id, battery_id: r.battery_id, kind: r.kind, title: r.title,
        due_on: addDays(performedOn, r.repeat_days), repeat_days: r.repeat_days, completed: false, notes: r.notes,
      })
      .select("id")
      .single();
    nextId = data?.id;
  }
  refresh(id);
  return { ok: true, nextId };
}

export async function reopenMaintenance(id: string): Promise<Result> {
  const ctx = await writeContext("maintenance");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid record." };
  const { data: r } = await ctx.supabase.from("maintenance_records").select("performed_on, due_on").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!r) return { error: "That entry no longer exists." };
  const { error } = await ctx.supabase.from("maintenance_records").update({ completed: false, due_on: r.due_on ?? r.performed_on, performed_on: null }).eq("id", id);
  if (error) return { error: "We couldn't reopen this entry." };
  refresh(id);
  return { ok: true };
}

export async function deleteMaintenance(id: string): Promise<Result> {
  const ctx = await writeContext("maintenance");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid record." };
  const { error } = await ctx.supabase.from("maintenance_records").delete().eq("id", id).eq("organisation_id", ctx.org);
  if (error) return { error: "We couldn't delete this entry." };
  await clearReminders(ctx.supabase, ctx.ws.user.id, id);
  refresh();
  redirect("/app/maintenance?deleted=1");
}
