import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  BadgeCheck,
  Database,
  Eye,
  FileClock,
  Layers,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroPreview } from "@/components/marketing/hero-preview";
import { InteractivePreview } from "@/components/marketing/interactive-preview";
import { FeatureVisual } from "@/components/marketing/feature-visual";
import { PricingTable } from "@/components/marketing/pricing-table";
import { BETA_ALL_FEATURES_FREE } from "@/lib/plans";
import { Faq, faqJsonLd } from "@/components/marketing/faq";
import { Container, Eyebrow, JsonLd, SectionHeading } from "@/components/marketing/section";
import { FEATURES } from "@/lib/content/features";
import { siteConfig } from "@/lib/env";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "DroneFlyers FlightDesk · Plan smarter. Fly safer. Work professionally." },
  description:
    "Plan flights, check UK airspace, understand drone-specific weather and manage your drones, logbook and drone business from one platform built for UK pilots.",
  alternates: { canonical: "/" },
};

const BENEFITS = [
  { icon: Eye, title: "Honest by design", body: "Live data, sample data and missing data are always labelled. A clear map is never presented as permission to fly." },
  { icon: FileClock, title: "Sources on every check", body: "Each briefing records which data was used and when it was retrieved, so you can show your working." },
  { icon: Layers, title: "One place, not six apps", body: "Airspace, weather, missions, logbook, fleet and business records share the same aircraft and locations." },
  { icon: Smartphone, title: "Built for the field", body: "Fast and readable on a phone at the launch site, detailed on a laptop when you plan." },
  { icon: ShieldCheck, title: "Private by default", body: "Row-level security keeps every organisation's records separate. We don't sell your data." },
  { icon: BadgeCheck, title: "Made for UK pilots", body: "Built around UK rules, UK AIS data and CAA guidance, with an architecture ready for more countries." },
];

export default function HomePage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: siteConfig.name,
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          url: siteConfig.url,
          description: siteConfig.description,
          offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" },
        }}
      />
      <JsonLd data={faqJsonLd()} />

      {/* 1. Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-hero-glow" aria-hidden />
        <div className="absolute inset-0 -z-10 bg-grid mask-fade-b opacity-70" aria-hidden />
        <Container className="pb-20 pt-16 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center animate-fade-up">
            <Link
              href="/flight-checker"
              className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface/70 py-1 pl-1 pr-3 text-[12.5px] text-ink-2 backdrop-blur transition-colors hover:border-brand/40"
            >
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11.5px] font-medium text-[#a9c3ff]">Early access</span>
              Built for the UK&apos;s 2026 drone rules
              <ArrowRight className="size-3.5 text-muted" />
            </Link>
            <h1 className="text-gradient mt-7 text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[58px] lg:text-[66px]">
              Your entire drone operation. One powerful platform.
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-relaxed text-muted">
              Plan flights, check airspace, understand weather conditions and manage your drones from one intelligent platform.
            </p>
            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/signup">
                  Start for free <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                <Link href="#explore">Explore FlightDesk</Link>
              </Button>
            </div>
            <p className="mt-4 text-[12.5px] text-subtle">Free plan available. No card required.</p>
          </div>
          <div className="mx-auto mt-16 max-w-6xl">
            <HeroPreview />
          </div>
        </Container>
      </section>

      {/* 2. Interactive product preview */}
      <section id="explore" className="scroll-mt-20 border-t border-line py-24">
        <Container>
          <SectionHeading
            eyebrow="Explore FlightDesk"
            title="From pre-flight check to logbook entry."
            description="Every part of FlightDesk shares the same aircraft, locations and records. Click through a few of the views."
          />
          <div className="mt-12">
            <InteractivePreview />
          </div>
        </Container>
      </section>

      {/* 3–8. Feature sections */}
      <section className="border-t border-line py-12">
        <Container>
          {FEATURES.map((f, i) => (
            <div key={f.slug} id={f.slug} className="grid scroll-mt-20 items-center gap-10 py-16 lg:grid-cols-2 lg:gap-20">
              <div className={cn(i % 2 === 1 && "lg:order-2")}>
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl border border-line-strong bg-surface-2 text-[#8fb3ff] shadow-card">
                    <f.icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <Eyebrow>{f.name}</Eyebrow>
                </div>
                <h2 className="mt-5 text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] sm:text-[34px]">{f.headline}</h2>
                <p className="mt-4 text-[15.5px] leading-relaxed text-muted">{f.summary}</p>
                <ul className="mt-7 grid gap-x-6 gap-y-5 sm:grid-cols-2">
                  {f.points.map((p) => (
                    <li key={p.title}>
                      <p className="text-[14px] font-medium text-ink">{p.title}</p>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-muted">{p.body}</p>
                    </li>
                  ))}
                </ul>
                <Link href={`/features/${f.slug}`} className="mt-7 inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#8fb3ff] hover:text-cyan">
                  Learn more about {f.name} <ArrowRight className="size-3.5" />
                </Link>
              </div>
              <div className={cn(i % 2 === 1 && "lg:order-1")}>
                <FeatureVisual slug={f.slug} />
              </div>
            </div>
          ))}
        </Container>
      </section>

      {/* 9. Pricing */}
      <section id="pricing" className="scroll-mt-20 border-t border-line py-24">
        <Container>
          <SectionHeading
            align="center"
            eyebrow="Pricing"
            title={BETA_ALL_FEATURES_FREE ? "Free while we're in beta." : "Start free. Upgrade when you fly more."}
            description={BETA_ALL_FEATURES_FREE ? "One platform for recreational pilots and commercial operators. Every feature is free during the beta." : "One platform for recreational pilots and commercial operators. Features unlock with your plan."}
          />
          <div className="mt-12">
            <PricingTable />
          </div>
        </Container>
      </section>

      {/* 10. Benefits — light working surface */}
      <section className="bg-paper py-24 text-paper-ink">
        <Container>
          <div className="max-w-2xl">
            <p className="text-[12.5px] font-medium uppercase tracking-[0.14em] text-brand-strong">Why FlightDesk</p>
            <h2 className="mt-4 text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[38px]">Software you can trust at the launch site.</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-paper-muted">
              We built FlightDesk around one principle: show pilots exactly what is known, where it came from, and what they still need to check.
            </p>
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-paper-line bg-paper-line sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map((b) => (
              <div key={b.title} className="bg-white p-7">
                <b.icon className="size-5 text-brand-strong" strokeWidth={1.75} />
                <p className="mt-4 text-[15px] font-semibold">{b.title}</p>
                <p className="mt-1.5 text-[14px] leading-relaxed text-paper-muted">{b.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 11. FAQ */}
      <section id="faq" className="scroll-mt-20 py-24">
        <Container className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
          <SectionHeading eyebrow="FAQ" title="Questions pilots ask us." description="Can't find what you need? Email us and a real person will reply." />
          <Faq />
        </Container>
      </section>

      {/* 12. Final CTA */}
      <section className="pb-24">
        <Container>
          <div className="relative overflow-hidden rounded-3xl border border-line-strong bg-surface px-6 py-16 text-center shadow-card sm:px-12">
            <div className="absolute inset-0 bg-hero-glow" aria-hidden />
            <div className="absolute inset-0 bg-grid opacity-60 mask-radial" aria-hidden />
            <div className="relative mx-auto max-w-2xl">
              <Database className="mx-auto size-6 text-cyan" strokeWidth={1.75} />
              <h2 className="mt-5 text-[30px] font-semibold leading-tight tracking-[-0.025em] sm:text-[40px]">Bring your whole operation into one desk.</h2>
              <p className="mt-4 text-[16px] text-muted">Create your free account in under a minute and be first in line as each module goes live.</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Button asChild size="lg">
                  <Link href="/signup">
                    Start for free <ArrowRight />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link href="/pricing">Compare plans</Link>
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
