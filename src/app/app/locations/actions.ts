"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace } from "@/lib/workspace";
import { uuid } from "@/lib/validation/common";

const schema = z.object({
  name: z.string().trim().min(1, "Give the location a name.").max(120),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  postcode: z.string().trim().max(10).nullable(),
});

type Result = { error?: string };

export async function saveLocation(input: z.input<typeof schema>): Promise<Result> {
  const ws = await getWorkspace();
  if (ws.mode === "demo") return { error: "Saving is disabled in the demo workspace." };
  if (!ws.organisation) return { error: "Your workspace isn't set up yet." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid location." };
  const supabase = await createClient();
  if (!supabase) return { error: "Service unavailable." };
  const v = parsed.data;
  const { error } = await supabase.from("flight_locations").insert({
    organisation_id: ws.organisation.id,
    created_by: ws.user.id,
    name: v.name,
    latitude: v.lat,
    longitude: v.lon,
    postcode: v.postcode,
  });
  if (error) {
    if (error.message.includes("PLAN_LIMIT")) return { error: "Free Flyer includes 3 saved locations. Remove one or upgrade to Pro for unlimited locations." };
    if (error.code === "42501") return { error: "You don't have permission to save locations in this workspace." };
    return { error: "We couldn't save that location." };
  }
  revalidatePath("/app", "layout");
  return {};
}

export async function deleteLocation(id: string): Promise<Result> {
  const ws = await getWorkspace();
  if (ws.mode === "demo" || !ws.organisation) return { error: "Not available in the demo workspace." };
  if (!uuid.safeParse(id).success) return { error: "Invalid location." };
  const supabase = await createClient();
  if (!supabase) return { error: "Service unavailable." };
  const { error } = await supabase.from("flight_locations").delete().eq("id", id).eq("organisation_id", ws.organisation.id);
  if (error) return { error: "We couldn't remove that location." };
  revalidatePath("/app", "layout");
  return {};
}
