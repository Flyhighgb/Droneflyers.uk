import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Create any reminders whose condition is now met in the user's own records
 * (maintenance due, battery thresholds they set, planned missions and scheduled
 * jobs). The database deduplicates, so it is safe to call on every request;
 * React's cache makes the layout and page share one call per request.
 */
export const refreshNotifications = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return;
  await supabase.rpc("refresh_notifications");
});
