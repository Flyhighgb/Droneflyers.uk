"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { rateLimit } from "@/lib/rate-limit";
import { getStripe } from "@/lib/billing/stripe";
import { fieldErrors, password as passwordRule, type FormState } from "@/lib/validation/auth";

const DEMO: FormState = { error: "Changes can't be saved in the demo workspace." };

const optionalId = z
  .string()
  .trim()
  .max(40)
  .regex(/^[A-Za-z0-9-]*$/, "Use letters, numbers and dashes only.")
  .transform((v) => (v === "" ? null : v.toUpperCase()));

const profileSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your name.").max(120),
  pilotType: z.enum(["recreational", "professional"]),
  flyerId: optionalId,
  operatorId: optionalId,
  timezone: z.string().trim().min(1).max(64),
});

export async function updateProfile(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await getUser();
  if (!supabase) return DEMO;
  if (!user) redirect("/login");
  const parsed = profileSchema.safeParse({
    fullName: formData.get("fullName"),
    pilotType: formData.get("pilotType"),
    flyerId: formData.get("flyerId") ?? "",
    operatorId: formData.get("operatorId") ?? "",
    timezone: formData.get("timezone") ?? "Europe/London",
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      pilot_type: parsed.data.pilotType,
      flyer_id: parsed.data.flyerId,
      operator_id: parsed.data.operatorId,
      timezone: parsed.data.timezone,
    })
    .eq("id", user.id);
  if (error) return { error: "We couldn't save your profile. Please try again." };
  await supabase.auth.updateUser({ data: { full_name: parsed.data.fullName } });
  revalidatePath("/app", "layout");
  return { ok: true, message: "Profile saved." };
}

const passwordSchema = z
  .object({ current: z.string().min(1, "Enter your current password."), password: passwordRule, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Passwords don't match.", path: ["confirm"] });

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await getUser();
  if (!supabase) return DEMO;
  if (!user?.email) redirect("/login");
  if (!rateLimit(`pw:${user.id}`, 5, 15 * 60_000).ok) return { error: "Too many attempts. Please wait a few minutes." };
  const parsed = passwordSchema.safeParse({ current: formData.get("current"), password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  // Re-authenticate before a sensitive change.
  const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (authError) return { fieldErrors: { current: ["That password isn't right."] } };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.code === "same_password" ? "Choose a password you haven't used before." : "We couldn't change your password. Please try again." };
  return { ok: true, message: "Password changed." };
}

const NOTIFY_KEYS = ["mission_upcoming", "weather_change", "maintenance_due", "battery_maintenance", "data_warning", "subscription", "job_reminder"] as const;

export async function updateNotificationPrefs(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await getUser();
  if (!supabase) return DEMO;
  if (!user) redirect("/login");
  const prefs: Record<string, { email: boolean; inApp: boolean }> = {};
  for (const k of NOTIFY_KEYS) prefs[k] = { inApp: formData.get(`${k}.inApp`) === "on", email: formData.get(`${k}.email`) === "on" };
  const { error } = await supabase.from("profiles").update({ notification_prefs: prefs }).eq("id", user.id);
  if (error) return { error: "We couldn't save your preferences." };
  revalidatePath("/app/settings");
  return { ok: true, message: "Notification preferences saved." };
}

export async function deleteAccount(_: FormState, formData: FormData): Promise<FormState> {
  const { supabase, user } = await getUser();
  if (!supabase) return DEMO;
  if (!user?.email) redirect("/login");
  if (String(formData.get("confirmText")).trim() !== "DELETE") return { fieldErrors: { confirmText: ["Type DELETE to confirm."] } };
  if (!rateLimit(`del:${user.id}`, 5, 15 * 60_000).ok) return { error: "Too many attempts. Please wait a few minutes." };
  const { error: authError } = await supabase.auth.signInWithPassword({ email: user.email, password: String(formData.get("password") ?? "") });
  if (authError) return { fieldErrors: { password: ["That password isn't right."] } };

  const admin = createAdminClient();
  if (!admin) return { error: "Account deletion isn't available in this environment yet (server key not configured). Contact support and we'll delete it for you." };

  // Personal workspaces (and everything in them) go with the account. Shared
  // team workspaces are kept for the remaining members.
  // Paid subscriptions on those workspaces are cancelled first, so nobody is
  // billed for a deleted account. Stripe keeps invoices for accounting.
  const { data: personal } = await admin.from("organisations").select("id").eq("created_by", user.id).eq("is_personal", true);
  const orgIds = (personal ?? []).map((o) => o.id);
  if (orgIds.length) {
    const { data: subs } = await admin.from("subscriptions").select("stripe_subscription_id, status").in("organisation_id", orgIds).not("stripe_subscription_id", "is", null);
    const live = (subs ?? []).filter((s) => !["canceled", "incomplete_expired"].includes(s.status));
    if (live.length) {
      const stripe = getStripe();
      if (!stripe) return { error: "We couldn't cancel your paid plan automatically. Nothing was deleted; please contact support." };
      try {
        for (const s of live) await stripe.subscriptions.cancel(s.stripe_subscription_id!);
      } catch {
        return { error: "We couldn't cancel your paid plan. Nothing was deleted; please try again or contact support." };
      }
    }
  }
  const { error: orgError } = await admin.from("organisations").delete().eq("created_by", user.id).eq("is_personal", true);
  if (orgError) return { error: "We couldn't delete your workspace data. Nothing was deleted; please try again." };
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "We couldn't delete your account. Please contact support." };
  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}
