"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formObject, optDate, optNumber, optText, uuid } from "@/lib/validation/common";
import { issues, writeContext } from "@/lib/guard";
import { todayUk } from "@/lib/time";
import type { FormState } from "@/lib/validation/auth";

type Result = { ok?: boolean; error?: string };

const schema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Give the battery a label.").max(60, "Use 60 characters or fewer."),
  drone_id: z.string().regex(/^[0-9a-f-]{36}$/i).or(z.literal("")).default(""),
  serial_number: optText(80),
  capacity_mah: optNumber(1, 100000, "Capacity"),
  purchase_date: optDate,
  charge_cycles: z.union([z.literal(""), z.coerce.number().int("Use a whole number.").min(0, "Cycles can't be negative.").max(100000)]).transform((v) => (v === "" ? 0 : v)),
  condition: z.enum(["excellent", "good", "fair", "poor"]),
  cycle_alert_at: optNumber(1, 100000, "Reminder threshold"),
  next_check_on: optDate,
  notes: optText(2000),
});

function refresh(id?: string) {
  revalidatePath("/app/batteries");
  if (id) revalidatePath(`/app/batteries/${id}`);
  revalidatePath("/app");
}

export async function saveBattery(_: FormState, fd: FormData): Promise<FormState> {
  const raw = formObject(fd);
  const ctx = await writeContext("batteries");
  if ("error" in ctx) return { error: ctx.error, values: raw };
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: issues(parsed.error), values: raw };
  const { id, ...v } = parsed.data;
  if (v.cycle_alert_at != null && !Number.isInteger(v.cycle_alert_at)) return { fieldErrors: { cycle_alert_at: ["Use a whole number."] }, values: raw };
  const row = { ...v, capacity_mah: v.capacity_mah == null ? null : Math.round(v.capacity_mah), drone_id: v.drone_id || null };
  let batteryId = id;
  if (id) {
    if (!uuid.safeParse(id).success) return { error: "Invalid battery.", values: raw };
    const { data, error } = await ctx.supabase.from("batteries").update(row).eq("id", id).eq("organisation_id", ctx.org).select("id").maybeSingle();
    if (error || !data) return { error: "We couldn't save the battery. Please try again.", values: raw };
  } else {
    const { data, error } = await ctx.supabase.from("batteries").insert({ ...row, organisation_id: ctx.org, created_by: ctx.ws.user.id }).select("id").single();
    if (error) return { error: "We couldn't add the battery. Please try again.", values: raw };
    batteryId = data.id;
  }
  refresh(batteryId);
  redirect(`/app/batteries/${batteryId}?saved=1`);
}

/** Add to (or set) the recorded charge-cycle count. Values are entered by the pilot. */
export async function recordCycles(id: string, mode: "add" | "set", value: number): Promise<Result> {
  const ctx = await writeContext("batteries");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success || !Number.isInteger(value) || value < 0 || value > 100000) return { error: "Enter a whole number of cycles." };
  const { data: b } = await ctx.supabase.from("batteries").select("charge_cycles, condition").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!b) return { error: "That battery no longer exists." };
  if (b.condition === "retired") return { error: "This battery is retired." };
  const next = mode === "add" ? b.charge_cycles + value : value;
  if (next > 100000) return { error: "That's more cycles than we can record." };
  const { error } = await ctx.supabase.from("batteries").update({ charge_cycles: next }).eq("id", id);
  if (error) return { error: "We couldn't update the cycle count." };
  refresh(id);
  return { ok: true };
}

const retireSchema = z.object({
  retired_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date."),
  replaced_by: z.string().regex(/^[0-9a-f-]{36}$/i).or(z.literal("")),
  log: z.boolean(),
});

/** Retire a battery, optionally naming its replacement and logging the replacement as maintenance. */
export async function retireBattery(id: string, input: z.input<typeof retireSchema>): Promise<Result> {
  const ctx = await writeContext("batteries");
  if ("error" in ctx) return { error: ctx.error };
  const v = retireSchema.safeParse(input);
  if (!v.success || !uuid.safeParse(id).success) return { error: v.success ? "Invalid battery." : v.error.issues[0].message };
  if (v.data.replaced_by === id) return { error: "A battery can't replace itself." };
  if (v.data.retired_at > todayUk()) return { error: "The retirement date can't be in the future." };
  const { data: b } = await ctx.supabase.from("batteries").select("label, drone_id").eq("id", id).eq("organisation_id", ctx.org).maybeSingle();
  if (!b) return { error: "That battery no longer exists." };
  let replacement: { label: string } | null = null;
  if (v.data.replaced_by) {
    const { data } = await ctx.supabase.from("batteries").select("label").eq("id", v.data.replaced_by).eq("organisation_id", ctx.org).maybeSingle();
    if (!data) return { error: "Choose a replacement battery from your list." };
    replacement = data;
  }
  const { error } = await ctx.supabase
    .from("batteries")
    .update({ condition: "retired", retired_at: v.data.retired_at, replaced_by: v.data.replaced_by || null, next_check_on: null })
    .eq("id", id);
  if (error) return { error: "We couldn't retire the battery." };
  if (v.data.log) {
    // RLS also requires the maintenance feature for this insert.
    await ctx.supabase.from("maintenance_records").insert({
      organisation_id: ctx.org,
      created_by: ctx.ws.user.id,
      drone_id: b.drone_id,
      battery_id: id,
      kind: "battery_replacement",
      title: replacement ? `Replaced ${b.label} with ${replacement.label}` : `Retired ${b.label}`,
      performed_on: v.data.retired_at,
      completed: true,
    });
    revalidatePath("/app/maintenance");
  }
  refresh(id);
  return { ok: true };
}

export async function restoreBattery(id: string): Promise<Result> {
  const ctx = await writeContext("batteries");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid battery." };
  const { error } = await ctx.supabase.from("batteries").update({ condition: "fair", retired_at: null, replaced_by: null }).eq("id", id).eq("organisation_id", ctx.org);
  if (error) return { error: "We couldn't restore the battery." };
  refresh(id);
  return { ok: true };
}

export async function deleteBattery(id: string): Promise<Result> {
  const ctx = await writeContext("batteries");
  if ("error" in ctx) return { error: ctx.error };
  if (!uuid.safeParse(id).success) return { error: "Invalid battery." };
  const { error } = await ctx.supabase.from("batteries").delete().eq("id", id).eq("organisation_id", ctx.org);
  if (error) return { error: "We couldn't delete the battery." };
  await ctx.supabase.from("notifications").delete().eq("user_id", ctx.ws.user.id).like("dedupe_key", `batt-%:${id}:%`);
  refresh();
  redirect("/app/batteries?deleted=1");
}
