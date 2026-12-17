import type { Metadata } from "next";
import { FeaturePage } from "@/components/marketing/feature-page";
import { getFeature } from "@/lib/content/features";

export const metadata: Metadata = {
  title: "UK Drone Flight Checker: airspace, FRZs, NOTAMs and weather",
  description:
    "Check UK airspace restrictions, Flight Restriction Zones, temporary restrictions, NOTAMs and weather for a location, time, aircraft and height, with sources and retrieval times on every result.",
  alternates: { canonical: "/flight-checker" },
};

export default function Page() {
  return <FeaturePage feature={getFeature("flight-checker")!} path="/flight-checker" />;
}
