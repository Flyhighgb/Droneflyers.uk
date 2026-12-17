import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured, reminderEmail, sendEmail } from "@/lib/email/send";
import type { NotificationKind } from "@/lib/supabase/types";

type Prefs = Record<string, { email?: boolean; inApp?: boolean }>;

/** Email preference with the same defaults as Settings: only billing emails are on unless the user opts in. */
export function wantsEmail(prefs: Prefs | null | undefined, kind: NotificationKind) {
  return prefs?.[kind]?.email ?? kind === "subscription";
}

const MAX_ATTEMPTS = 5;

/**
 * The scheduled job (run hourly by any cron: see docs/DEPLOYMENT.md).
 * 1. Creates reminders for every user from verified data conditions.
 * 2. Emails new reminders to users who chose email, one digest per user.
 * A reminder the user doesn't want by email is marked handled (emailed_at set,
 * email_attempts 0) without sending.
 */
export async function runScheduledNotifications() {
  const db = createAdminClient();
  if (!db) return { ok: false as const, error: "SUPABASE_SECRET_KEY is not set." };
  const now = new Date().toISOString();

  const { data: created, error: refreshError } = await db.rpc("refresh_all_notifications");
  if (refreshError) {
    await db.from("integration_status").update({ last_error_at: now, last_error: refreshError.message.slice(0, 500), updated_at: now }).eq("key", "scheduler");
    return { ok: false as const, error: refreshError.message };
  }

  const result = { ok: true as const, created: created ?? 0, emailed: 0, skipped: 0, failed: 0, emailConfigured: emailConfigured() };
  if (result.emailConfigured) {
    const since = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const { data: queue } = await db
      .from("notifications")
      .select("id, user_id, kind, title, body, href, email_attempts")
      .is("emailed_at", null)
      .lt("email_attempts", MAX_ATTEMPTS)
      .gte("created_at", since)
      .order("created_at")
      .limit(500);

    const byUser = new Map<string, NonNullable<typeof queue>>();
    for (const n of queue ?? []) byUser.set(n.user_id, [...(byUser.get(n.user_id) ?? []), n]);
    const userIds = [...byUser.keys()];
    const { data: profiles } = userIds.length ? await db.from("profiles").select("id, full_name, notification_prefs").in("id", userIds) : { data: [] };
    const profileOf = new Map((profiles ?? []).map((p) => [p.id, p]));
    let lastError: string | null = null;

    for (const [userId, items] of byUser) {
      const profile = profileOf.get(userId);
      const prefs = (profile?.notification_prefs ?? {}) as Prefs;
      const send = items.filter((n) => wantsEmail(prefs, n.kind));
      const skip = items.filter((n) => !wantsEmail(prefs, n.kind));
      if (skip.length) {
        await db.from("notifications").update({ emailed_at: now }).in("id", skip.map((n) => n.id));
        result.skipped += skip.length;
      }
      if (!send.length) continue;
      const { data: u } = await db.auth.admin.getUserById(userId);
      const to = u?.user?.email;
      if (!to) continue;
      const res = await sendEmail({ to, ...reminderEmail(profile?.full_name ?? null, send) });
      if (res.ok) {
        await db.from("notifications").update({ emailed_at: new Date().toISOString(), email_attempts: send[0].email_attempts + 1 }).in("id", send.map((n) => n.id));
        result.emailed += send.length;
      } else {
        lastError = res.error;
        for (const n of send) await db.from("notifications").update({ email_attempts: n.email_attempts + 1 }).eq("id", n.id);
        result.failed += send.length;
      }
    }
    await db
      .from("integration_status")
      .update(lastError ? { configured: true, last_error_at: now, last_error: lastError.slice(0, 500), updated_at: now } : { configured: true, last_success_at: now, updated_at: now })
      .eq("key", "email");
  }

  await db.from("integration_status").update({ configured: true, last_success_at: now, last_error: null, updated_at: now }).eq("key", "scheduler");
  return result;
}
