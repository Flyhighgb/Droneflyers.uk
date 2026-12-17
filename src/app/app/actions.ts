"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";

const prefsSchema = z.object({ hidden: z.array(z.string().max(40)).max(30) });

export async function saveDashboardPrefs(input: { hidden: string[] }): Promise<{ ok: boolean; error?: string }> {
  const parsed = prefsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid layout." };
  const { supabase, user } = await getUser();
  if (!supabase || !user) return { ok: false, error: "You're signed out." };
  const { data: current } = await supabase.from("profiles").select("dashboard_prefs").eq("id", user.id).maybeSingle();
  const prefs = { ...((current?.dashboard_prefs as Record<string, unknown>) ?? {}), hidden: parsed.data.hidden };
  const { error } = await supabase.from("profiles").update({ dashboard_prefs: prefs }).eq("id", user.id);
  if (error) return { ok: false, error: "Please try again." };
  revalidatePath("/app");
  return { ok: true };
}

export async function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  const { supabase, user } = await getUser();
  if (!supabase || !user) return { ok: false };
  const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).eq("show_in_app", true).is("read_at", null);
  revalidatePath("/app", "layout");
  return { ok: !error };
}
