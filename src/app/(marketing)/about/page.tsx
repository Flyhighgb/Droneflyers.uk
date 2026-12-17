import type { Metadata } from "next";
import { ProsePage } from "@/components/marketing/prose-page";
import { siteConfig } from "@/lib/env";

export const metadata: Metadata = { title: "About", description: "Why we're building DroneFlyers FlightDesk for UK drone pilots.", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return (
    <ProsePage title="About DroneFlyers FlightDesk">
      <p>
        DroneFlyers FlightDesk is being built for the UK&apos;s drone pilots, from weekend flyers to commercial operators. Most pilots juggle a map app, a weather app, a spreadsheet logbook, a notes app for maintenance and a folder of risk assessments. FlightDesk brings those together.
      </p>
      <h2>Our principles</h2>
      <ul>
        <li>Never fabricate aviation information. Every check shows its sources and when they were retrieved.</li>
        <li>Never imply permission to fly. Airspace, landowner permission and operational requirements are always kept separate.</li>
        <li>Label sample and demonstration data clearly, everywhere.</li>
        <li>Keep pilots&apos; data private and separated by design.</li>
      </ul>
      <h2>Contact</h2>
      <p>
        Email <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a>.
      </p>
    </ProsePage>
  );
}
