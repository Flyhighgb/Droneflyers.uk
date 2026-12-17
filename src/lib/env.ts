/**
 * Central place for reading public environment configuration.
 * Secrets (service role key, Stripe secret, weather/aviation API keys) are only
 * ever read in server-only modules — never import those into client components.
 */
export const siteConfig = {
  name: "DroneFlyers FlightDesk",
  shortName: "FlightDesk",
  domain: "droneflyers.uk",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "https://droneflyers.uk").replace(/\/$/, ""),
  tagline: "Plan smarter. Fly safer. Work professionally.",
  description:
    "FlightDesk is the all-in-one platform for UK drone pilots: airspace checks, drone-specific weather, mission planning, a digital flight logbook and business tools for commercial operators.",
  supportEmail: "support@droneflyers.uk",
  defaultRegion: "GB" as const,
};

export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

/** When Supabase is not configured the app runs as a clearly-labelled demo workspace. */
export function isSupabaseConfigured() {
  return getSupabasePublicConfig() !== null;
}
