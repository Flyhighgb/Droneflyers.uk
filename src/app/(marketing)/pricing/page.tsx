import type { Metadata } from "next";
import { Container, JsonLd, SectionHeading } from "@/components/marketing/section";
import { PricingTable } from "@/components/marketing/pricing-table";
import { Faq, faqJsonLd } from "@/components/marketing/faq";
import { BETA_ALL_FEATURES_FREE, PLANS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Free Flyer, FlightDesk Pro, Professional and Teams plans for UK drone pilots and commercial operators.",
  alternates: { canonical: "/pricing" },
};

const BETA_FAQ = [
  { q: "Is FlightDesk really free?", a: "Yes. While FlightDesk is in beta every feature is free, with no card needed." },
  { q: "What happens when paid plans launch?", a: "We'll email you well before anything changes. You can stay on Free Flyer or choose a paid plan. Nothing is ever charged unless you choose a plan yourself." },
  { q: "Will I lose my data after the beta?", a: "No. Your drones, flights, logbook and records stay in your account." },
  { q: "Do you offer plans for larger organisations?", a: "Teams will cover multiple pilots and shared aircraft. Get in touch if you'd like to try it during the beta." },
];

const PRICING_FAQ = [
  { q: "Can I switch between monthly and annual billing?", a: "Yes. You can change plan or billing interval at any time from Settings → Plan and billing." },
  { q: "What happens to my data if I downgrade?", a: "Nothing is deleted. Your records stay readable; you just can't create new items in modules your plan no longer includes." },
  { q: "Is there a discount for annual billing?", a: "Annual plans are priced at ten months, so you get two months free." },
  { q: "Do you offer plans for larger organisations?", a: "Teams covers multiple pilots and shared aircraft. Get in touch if you need more than that." },
];

export default function PricingPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: "DroneFlyers FlightDesk",
          offers: PLANS.filter((p) => !BETA_ALL_FEATURES_FREE || p.monthly === 0).map((p) => ({ "@type": "Offer", name: p.name, price: p.monthly.toFixed(2), priceCurrency: "GBP" })),
        }}
      />
      <JsonLd data={faqJsonLd(BETA_ALL_FEATURES_FREE ? BETA_FAQ : PRICING_FAQ)} />
      <section className="relative py-20">
        <div className="absolute inset-0 -z-10 bg-hero-glow" aria-hidden />
        <Container>
          <SectionHeading as="h1" align="center" eyebrow="Pricing" title="Simple plans for every kind of pilot." description={BETA_ALL_FEATURES_FREE ? "Free for everyone while we're in beta. Paid plans for heavier users are coming soon." : "Start free. Upgrade when you need mission planning, fleet management or business tools."} />
          <div className="mt-12">
            <PricingTable />
          </div>
        </Container>
      </section>
      <section className="border-t border-line py-20">
        <Container className="max-w-3xl">
          <h2 className="mb-8 text-[24px] font-semibold tracking-tight">{BETA_ALL_FEATURES_FREE ? "Beta questions" : "Billing questions"}</h2>
          <Faq items={BETA_ALL_FEATURES_FREE ? BETA_FAQ : PRICING_FAQ} />
        </Container>
      </section>
    </>
  );
}
