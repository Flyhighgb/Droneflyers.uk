import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/env";
import type { Database } from "./types";

/**
 * Service-role client. Bypasses RLS — use only in trusted server code for
 * operations a user cannot perform on their own rows (e.g. deleting the auth
 * user, Stripe webhooks). Never import from a client component.
 */
export function createAdminClient() {
  const cfg = getSupabasePublicConfig();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!cfg || !serviceKey) return null;
  return createClient<Database>(cfg.url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
