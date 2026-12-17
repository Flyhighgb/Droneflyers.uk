import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { MembershipRole, PlanTier, Profile, Subscription } from "@/lib/supabase/types";

export type Workspace = {
  mode: "live" | "demo";
  user: { id: string; email: string; name: string; avatarUrl: string | null };
  profile: Pick<Profile, "pilot_type" | "flyer_id" | "operator_id" | "country_code" | "timezone" | "dashboard_prefs" | "notification_prefs"> | null;
  organisation: { id: string; name: string; role: MembershipRole } | null;
  tier: PlanTier;
  subscription: Pick<Subscription, "status" | "billing_interval" | "current_period_end" | "cancel_at_period_end"> | null;
  isPlatformAdmin: boolean;
  setupError?: string;
};

const DEMO_WORKSPACE: Workspace = {
  mode: "demo",
  user: { id: "demo", email: "demo@droneflyers.uk", name: "Demo Pilot", avatarUrl: null },
  profile: {
    pilot_type: "professional",
    flyer_id: null,
    operator_id: null,
    country_code: "GB",
    timezone: "Europe/London",
    dashboard_prefs: {},
    notification_prefs: {},
  },
  organisation: { id: "demo", name: "Demo workspace", role: "owner" },
  tier: "professional",
  subscription: null,
  isPlatformAdmin: false,
};

/**
 * Resolves the signed-in user's workspace for this request. Every page in /app
 * calls this; it redirects to /login when there is no verified session, so
 * protection never relies on the proxy alone.
 */
export const getWorkspace = cache(async (): Promise<Workspace> => {
  if (!isSupabaseConfigured()) return DEMO_WORKSPACE;

  const { supabase, user } = await getUser();
  if (!supabase || !user) redirect("/login");

  const [{ data: profile, error: profileError }, { data: memberships }, { data: isAdmin }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url, pilot_type, flyer_id, operator_id, country_code, timezone, dashboard_prefs, notification_prefs, default_organisation_id")
      .eq("id", user.id)
      .maybeSingle(),
    supabase.from("memberships").select("organisation_id, role, organisations(name)").eq("user_id", user.id),
    supabase.rpc("is_platform_admin"),
  ]);

  const name =
    profile?.full_name || (user.user_metadata?.full_name as string | undefined) || user.email?.split("@")[0] || "Pilot";

  type MembershipRow = { organisation_id: string; role: MembershipRole; organisations: { name: string } | { name: string }[] | null };
  const rows = (memberships ?? []) as unknown as MembershipRow[];
  const current = rows.find((m) => m.organisation_id === profile?.default_organisation_id) ?? rows[0];
  const orgName = current ? (Array.isArray(current.organisations) ? current.organisations[0]?.name : current.organisations?.name) : undefined;

  let tier: PlanTier = "free";
  let subscription: Workspace["subscription"] = null;
  if (current) {
    const [{ data: t }, { data: sub }] = await Promise.all([
      supabase.rpc("org_tier", { org: current.organisation_id }),
      supabase
        .from("subscriptions")
        .select("status, billing_interval, current_period_end, cancel_at_period_end")
        .eq("organisation_id", current.organisation_id)
        .maybeSingle(),
    ]);
    tier = (t as PlanTier | null) ?? "free";
    subscription = sub ?? null;
  }

  return {
    mode: "live",
    user: { id: user.id, email: user.email ?? "", name, avatarUrl: profile?.avatar_url ?? null },
    profile: profile ?? null,
    organisation: current ? { id: current.organisation_id, name: orgName ?? "My workspace", role: current.role } : null,
    tier,
    subscription,
    isPlatformAdmin: Boolean(isAdmin),
    setupError: profileError
      ? "We couldn't load your profile. The database migrations may not have been applied yet."
      : !current
        ? "Your account has no workspace yet. The sign-up trigger may not be installed."
        : undefined,
  };
});
