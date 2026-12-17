import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { getSupabasePublicConfig } from "@/lib/env";
import type { Database } from "./types";

/** Request-scoped Supabase client that acts as the signed-in user (RLS applies). */
export async function createClient() {
  const cfg = getSupabasePublicConfig();
  if (!cfg) return null;
  const cookieStore = await cookies();
  return createServerClient<Database>(cfg.url, cfg.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Returns the verified user (validated against Supabase Auth, not just the cookie). */
export async function getUser() {
  const supabase = await createClient();
  if (!supabase) return { supabase: null, user: null } as const;
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user } as const;
}
