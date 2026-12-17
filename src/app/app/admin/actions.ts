"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePlatformAdmin } from "@/lib/admin/guard";

const BACK = "/app/admin?tab=users";

const compSchema = z.object({
  organisation_id: z.uuid(),
  tier: z.enum(["pro", "professional", "teams"]),
  note: z.string().trim().max(500).optional(),
});

/** Grants a complimentary plan to a workspace that has no Stripe subscription. Recorded in the audit log. */
export async function grantComplimentary(formData: FormData) {
  const { ws, db } = await requirePlatformAdmin();
  const parsed = compSchema.safeParse({ organisation_id: formData.get("organisation_id"), tier: formData.get("tier"), note: formData.get("note") || undefined });
  if (!db || !parsed.success) redirect(`${BACK}&msg=invalid`);
  const { organisation_id, tier, note } = parsed.data;
  const { data: sub } = await db.from("subscriptions").select("stripe_subscription_id, status, tier").eq("organisation_id", organisation_id).maybeSingle();
  if (sub?.stripe_subscription_id && ["active", "trialing", "past_due"].includes(sub.status)) redirect(`${BACK}&msg=has-stripe`);
  const { error } = await db
    .from("subscriptions")
    .upsert({ organisation_id, tier, status: "active", complimentary: true, admin_note: note ?? null, billing_interval: null, current_period_end: null }, { onConflict: "organisation_id" });
  if (error) redirect(`${BACK}&msg=failed`);
  await db.from("audit_logs").insert({ organisation_id, actor_id: ws.user.id, action: "admin_grant_plan", table_name: "subscriptions", changes: { before: { tier: sub?.tier ?? "free" }, after: { tier, complimentary: true, note: note ?? null } } });
  revalidatePath("/app/admin");
  redirect(`${BACK}&msg=granted`);
}

export async function revokeComplimentary(formData: FormData) {
  const { ws, db } = await requirePlatformAdmin();
  const organisation_id = z.uuid().safeParse(formData.get("organisation_id"));
  if (!db || !organisation_id.success) redirect(`${BACK}&msg=invalid`);
  const { data: sub } = await db.from("subscriptions").select("tier, complimentary").eq("organisation_id", organisation_id.data).maybeSingle();
  if (!sub?.complimentary) redirect(`${BACK}&msg=not-comp`);
  const { error } = await db.from("subscriptions").update({ tier: "free", complimentary: false, admin_note: null }).eq("organisation_id", organisation_id.data);
  if (error) redirect(`${BACK}&msg=failed`);
  await db.from("audit_logs").insert({ organisation_id: organisation_id.data, actor_id: ws.user.id, action: "admin_revoke_plan", table_name: "subscriptions", changes: { before: { tier: sub.tier, complimentary: true }, after: { tier: "free" } } });
  revalidatePath("/app/admin");
  redirect(`${BACK}&msg=revoked`);
}
