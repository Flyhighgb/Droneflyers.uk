import type { Metadata } from "next";
import { FeaturePage } from "@/components/marketing/feature-page";
import { getFeature } from "@/lib/content/features";

export const metadata: Metadata = {
  title: "Drone weather forecast: wind, gusts, rain and visibility",
  description:
    "Hourly wind, gusts, rain probability, visibility, cloud and daylight for drone pilots, compared against the limits you set for each aircraft.",
  alternates: { canonical: "/weather" },
};

export default function Page() {
  return <FeaturePage feature={getFeature("weather")!} path="/weather" />;
}
