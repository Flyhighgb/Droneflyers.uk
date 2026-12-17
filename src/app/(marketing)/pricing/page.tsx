import type { Metadata } from "next";
import { Container, JsonLd, SectionHeading } from "@/components/marketing/section";
import { PricingTable } from "@/components/marketing/pricing-table";
import { Faq, faqJsonLd } from "@/components/marketing/faq";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Free Flyer, FlightDesk Pro, Professional and Teams plans for UK drone pilots and commercial operators.",
  alternates: { canonical: "/pricing" },
};

const PRICING_FAQ = [
  { q: "Can I switch between monthly and annual billing?", a: "Yes. You can change plan or billing interval from your account settings once paid plans launch." },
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
          offers: PLANS.map((p) => ({ "@type": "Offer", name: p.name, price: p.monthly.toFixed(2), priceCurrency: "GBP" })),
        }}
      />
      <JsonLd data={faqJsonLd(PRICING_FAQ)} />
      <section className="relative py-20">
        <div className="absolute inset-0 -z-10 bg-hero-glow" aria-hidden />
        <Container>
          <SectionHeading as="h1" align="center" eyebrow="Pricing" title="Simple plans for every kind of pilot." description="Start free. Upgrade when you need mission planning, fleet management or business tools." />
          <div className="mt-12">
            <PricingTable />
          </div>
        </Container>
      </section>
      <section className="border-t border-line py-20">
        <Container className="max-w-3xl">
          <h2 className="mb-8 text-[24px] font-semibold tracking-tight">Billing questions</h2>
          <Faq items={PRICING_FAQ} />
        </Container>
      </section>
    </>
  );
}
