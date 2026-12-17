"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/workspace";
import { formObject, optDate, optNumber, optText, uuid } from "@/lib/validation/common";
import { fieldErrors, type FormState } from "@/lib/validation/auth";
import { CLASS_MARKS } from "@/lib/drone-specs";

const DEMO: FormState = { error: "Changes can't be saved in the demo workspace." };
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_IMAGE = 5 * 1024 * 1024;

const droneSchema = z.object({
  nickname: optText(80),
  manufacturer: z.string().trim().min(1, "Enter the manufacturer.").max(80),
  model: z.string().trim().min(1, "Enter the model.").max(80),
  serial_number: optText(80),
  takeoff_mass_g: optNumber(1, 999999, "Take-off mass"),
  class_mark: z
    .enum(["", ...CLASS_MARKS.map((c) => c.value)] as [string, ...string[]])
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null),
  has_camera: z.string().optional().transform((v) => v === "on"),
  remote_id: z.enum(["", "yes", "no"]).default("").transform((v) => (v === "" ? null : v === "yes")),
  purchase_date: optDate,
  warranty_expires: optDate,
  warranty_notes: optText(500),
  operator_id_displayed: optText(40),
  specs_source: optText(200),
  notes: optText(2000),
  m_max_wind_kmh: optNumber(0, 300, "Wind resistance"),
  m_max_flight_time_min: optNumber(0, 600, "Flight time"),
  m_ip_rating: optText(10),
  m_min_temp_c: optNumber(-60, 60, "Minimum temperature"),
  m_max_temp_c: optNumber(-60, 80, "Maximum temperature"),
  l_max_wind_kmh: optNumber(0, 300, "Your wind limit"),
  l_max_gust_kmh: optNumber(0, 300, "Your gust limit"),
  l_min_temp_c: optNumber(-60, 60, "Your temperature limit"),
  l_max_precip_prob: optNumber(0, 100, "Your rain probability limit"),
});

function toRow(d: z.infer<typeof droneSchema>) {
  return {
    nickname: d.nickname,
    manufacturer: d.manufacturer,
    model: d.model,
    serial_number: d.serial_number,
    takeoff_mass_g: d.takeoff_mass_g,
    class_mark: d.class_mark,
    has_camera: d.has_camera,
    remote_id: d.remote_id,
    purchase_date: d.purchase_date,
    warranty_expires: d.warranty_expires,
    warranty_notes: d.warranty_notes,
    operator_id_displayed: d.operator_id_displayed?.toUpperCase() ?? null,
    specs_source: d.specs_source,
    notes: d.notes,
    specs: {
      manufacturer: { max_wind_kmh: d.m_max_wind_kmh, max_flight_time_min: d.m_max_flight_time_min, ip_rating: d.m_ip_rating, min_temp_c: d.m_min_temp_c, max_temp_c: d.m_max_temp_c },
      limits: { max_wind_kmh: d.l_max_wind_kmh, max_gust_kmh: d.l_max_gust_kmh, min_temp_c: d.l_min_temp_c, max_precip_prob: d.l_max_precip_prob },
    },
  };
}

async function uploadImage(file: FormDataEntryValue | null, orgId: string, droneId: string): Promise<{ path?: string; error?: string }> {
  if (!(file instanceof File) || file.size === 0) return {};
  const ext = IMAGE_TYPES[file.type];
  if (!ext) return { error: "Upload a JPEG, PNG or WebP image." };
  if (file.size > MAX_IMAGE) return { error: "Images must be 5 MB or smaller." };
  const supabase = await createClient();
  if (!supabase) return {};
  const path = `${orgId}/drones/${droneId}/${randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("aircraft-images").upload(path, file, { contentType: file.type, upsert: false });
  if (error) return { error: "The image couldn't be uploaded." };
  return { path };
}

export async function saveDrone(_: FormState, formData: FormData): Promise<FormState> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return DEMO;
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { error: "Your workspace isn't set up." };
  const raw = formObject(formData);
  const parsed = droneSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values: raw };
  const row = toRow(parsed.data);
  const id = raw.id ? uuid.safeParse(raw.id) : null;
  if (id && !id.success) return { error: "Invalid aircraft." };

  let droneId = id?.data;
  if (droneId) {
    const { error } = await supabase.from("drones").update(row).eq("id", droneId).eq("organisation_id", ws.organisation.id);
    if (error) return { error: "We couldn't save the aircraft. Please try again.", values: raw };
  } else {
    const { data, error } = await supabase
      .from("drones")
      .insert({ ...row, organisation_id: ws.organisation.id, created_by: ws.user.id })
      .select("id")
      .single();
    if (error) {
      if (error.message.startsWith("PLAN_LIMIT"))
        return { error: "Free Flyer includes one active drone. Archive your existing drone or upgrade to Pro to add more.", values: raw };
      return { error: "We couldn't add the aircraft. Please try again.", values: raw };
    }
    droneId = data.id;
  }

  const img = await uploadImage(formData.get("image"), ws.organisation.id, droneId!);
  if (img.error) {
    revalidatePath("/app/drones");
    return { error: `Aircraft saved, but ${img.error.charAt(0).toLowerCase()}${img.error.slice(1)}`, values: raw };
  }
  if (img.path) await supabase.from("drones").update({ image_path: img.path }).eq("id", droneId!);

  revalidatePath("/app/drones");
  revalidatePath("/app");
  redirect(`/app/drones/${droneId}?saved=1`);
}

export async function setDroneStatus(id: string, status: "active" | "maintenance" | "archived"): Promise<{ ok: boolean; error?: string }> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { ok: false, error: DEMO.error };
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid aircraft." };
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { ok: false };
  if (status !== "archived") {
    // Restoring counts against the Free plan's active-drone limit.
    const { data: current } = await supabase.from("drones").select("status").eq("id", id).maybeSingle();
    if (current?.status === "archived" && ws.tier === "free") {
      const { count } = await supabase.from("drones").select("id", { count: "exact", head: true }).eq("organisation_id", ws.organisation.id).neq("status", "archived");
      if ((count ?? 0) >= 1) return { ok: false, error: "Free Flyer includes one active drone. Archive the other drone first, or upgrade." };
    }
  }
  const { error } = await supabase.from("drones").update({ status }).eq("id", id).eq("organisation_id", ws.organisation.id);
  revalidatePath("/app/drones");
  revalidatePath(`/app/drones/${id}`);
  revalidatePath("/app");
  return error ? { ok: false, error: "Please try again." } : { ok: true };
}

export async function deleteDrone(id: string): Promise<{ ok: boolean; error?: string }> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { ok: false, error: DEMO.error };
  if (!uuid.safeParse(id).success) return { ok: false, error: "Invalid aircraft." };
  const supabase = await createClient();
  if (!supabase || !ws.organisation) return { ok: false };
  const { data: drone } = await supabase.from("drones").select("image_path").eq("id", id).eq("organisation_id", ws.organisation.id).maybeSingle();
  const { error } = await supabase.from("drones").delete().eq("id", id).eq("organisation_id", ws.organisation.id);
  if (error) return { ok: false, error: "We couldn't delete the aircraft." };
  if (drone?.image_path) await supabase.storage.from("aircraft-images").remove([drone.image_path]);
  revalidatePath("/app/drones");
  revalidatePath("/app");
  redirect("/app/drones?deleted=1");
}
