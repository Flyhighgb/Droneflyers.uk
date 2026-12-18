import type { PlanTier } from "@/lib/supabase/types";

/**
 * Subscription plans. Prices are proposed introductory prices and are
 * configuration, not code: change them here (display) and in Stripe (billing).
 * Feature gates mirror public.org_has_feature() in the database — the database
 * is the enforcement point; this file drives the UI.
 */
export type Feature =
  | "flight_checker"
  | "weather_basic"
  | "weather_intelligence"
  | "advanced_briefings"
  | "missions"
  | "batteries"
  | "maintenance"
  | "reports"
  | "customers"
  | "jobs"
  | "documents"
  | "multi_pilot";

export interface Plan {
  tier: PlanTier;
  name: string;
  short: string;
  monthly: number; // GBP
  annual: number; // GBP per year
  audience: string;
  highlight?: boolean;
  limits: { drones: number | null; savedLocations: number | null };
  features: string[];
}

/**
 * Free beta. While true, the public site shows paid plans as "coming soon"
 * and every account gets every feature. The database enforces the same thing
 * through public.beta_all_features() (platform_settings 'beta_all_features');
 * switch both off together when paid plans launch.
 */
export const BETA_ALL_FEATURES_FREE = true;

/** Name to show for the user's current plan. */
export function planLabel(tier: PlanTier): string {
  return BETA_ALL_FEATURES_FREE ? "Free beta" : getPlan(tier).name;
}

const ANNUAL_MONTHS_CHARGED = 10; // two months free on annual billing (proposal)

function annual(monthly: number) {
  return Math.round(monthly * ANNUAL_MONTHS_CHARGED * 100) / 100;
}

export const PLANS: Plan[] = [
  {
    tier: "free",
    name: "Free Flyer",
    short: "Free",
    monthly: 0,
    annual: 0,
    audience: "For getting started with recreational flying.",
    limits: { drones: 1, savedLocations: 3 },
    features: ["Basic flight checker", "One registered drone", "Basic flight logbook", "Up to 3 saved locations", "Basic weather summary"],
  },
  {
    tier: "pro",
    name: "FlightDesk Pro",
    short: "Pro",
    monthly: 9.99,
    annual: annual(9.99),
    audience: "For enthusiasts who fly often and want the full toolkit.",
    highlight: true,
    limits: { drones: null, savedLocations: null },
    features: [
      "Advanced flight briefings",
      "Drone-specific weather intelligence",
      "Unlimited drone profiles",
      "Mission planner",
      "Full flight history",
      "Battery management",
      "Maintenance tracking",
      "PDF and CSV reports",
    ],
  },
  {
    tier: "professional",
    name: "FlightDesk Professional",
    short: "Professional",
    monthly: 24.99,
    annual: annual(24.99),
    audience: "For commercial operators running a drone business.",
    limits: { drones: null, savedLocations: null },
    features: ["Everything in Pro", "Customer management", "Job scheduling", "Risk assessment workflows", "Professional client reports", "Business management tools"],
  },
  {
    tier: "teams",
    name: "FlightDesk Teams",
    short: "Teams",
    monthly: 59.99,
    annual: annual(59.99),
    audience: "For organisations with multiple pilots and shared aircraft.",
    limits: { drones: null, savedLocations: null },
    features: ["Everything in Professional", "Multiple pilots", "Shared aircraft", "Team roles and permissions", "Organisation dashboard"],
  },
];

const TIER_RANK: Record<PlanTier, number> = { free: 0, pro: 1, professional: 2, teams: 3 };

const FEATURE_MIN_TIER: Record<Feature, PlanTier> = {
  flight_checker: "free",
  weather_basic: "free",
  weather_intelligence: "pro",
  advanced_briefings: "pro",
  missions: "pro",
  batteries: "pro",
  maintenance: "pro",
  reports: "pro",
  customers: "professional",
  jobs: "professional",
  documents: "professional",
  multi_pilot: "teams",
};

export function getPlan(tier: PlanTier): Plan {
  return PLANS.find((p) => p.tier === tier) ?? PLANS[0];
}

export function hasFeature(tier: PlanTier, feature: Feature) {
  return TIER_RANK[tier] >= TIER_RANK[FEATURE_MIN_TIER[feature]];
}

export function minTierFor(feature: Feature): Plan {
  return getPlan(FEATURE_MIN_TIER[feature]);
}

export function formatPrice(gbp: number) {
  return gbp === 0 ? "£0" : `£${gbp.toFixed(2)}`;
}
