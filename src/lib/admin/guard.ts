import "server-only";
import { notFound } from "next/navigation";
import { getWorkspace } from "@/lib/workspace";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Platform-admin gate. Membership in platform_admins is checked through the
 * user's own session (is_platform_admin()); only then is the service-role
 * client handed out. Anyone else gets a 404, so the panel isn't advertised.
 */
export async function requirePlatformAdmin() {
  const ws = await getWorkspace();
  if (ws.mode !== "live" || !ws.isPlatformAdmin) notFound();
  const db = createAdminClient();
  return { ws, db };
}
