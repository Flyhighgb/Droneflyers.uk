import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { Container, SectionHeading } from "@/components/marketing/section";
import { featureHref } from "@/components/marketing/feature-page";
import { FEATURES } from "@/lib/content/features";

export const metadata: Metadata = {
  title: "Features",
  description: "Flight checker, drone weather, mission planner, digital logbook, drone and battery management and a business hub for commercial operators.",
  alternates: { canonical: "/features" },
};

export default function FeaturesPage() {
  return (
    <section className="relative py-20">
      <div className="absolute inset-0 -z-10 bg-hero-glow" aria-hidden />
      <Container>
        <SectionHeading
          as="h1"
          eyebrow="Features"
          title="Everything a drone pilot needs, in one place."
          description="Six connected modules that share your aircraft, locations and records."
        />
        <div className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Link key={f.slug} href={featureHref(f.slug)} className="group flex flex-col rounded-2xl border border-line bg-surface p-7 shadow-card transition-[border-color,transform] hover:-translate-y-0.5 hover:border-line-strong">
              <span className="flex size-11 items-center justify-center rounded-xl border border-line-strong bg-surface-2 text-[#8fb3ff]">
                <f.icon className="size-5" strokeWidth={1.75} />
              </span>
              <h2 className="mt-6 text-[17px] font-semibold">{f.name}</h2>
              <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted">{f.summary}</p>
              <span className="mt-6 inline-flex items-center gap-1 text-[13.5px] font-medium text-[#8fb3ff] group-hover:text-cyan">
                Explore <ArrowRight className="size-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
