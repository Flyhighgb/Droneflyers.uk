import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpenText } from "lucide-react";
import { Container, SectionHeading } from "@/components/marketing/section";
import { GUIDES } from "@/lib/content/guides";

export const metadata: Metadata = {
  title: "UK Drone Guides",
  description: "Plain-English guides to UK drone rules, Flyer ID and Operator ID, airspace restrictions and weather, with links to official CAA sources.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <section className="relative py-20">
      <div className="absolute inset-0 -z-10 bg-hero-glow" aria-hidden />
      <Container>
        <SectionHeading as="h1" eyebrow="Drone Guides" title="Fly in the UK with confidence." description="Plain-English explainers with links to the official sources. General information, not legal advice." />
        <div className="mt-14 grid gap-4 md:grid-cols-2">
          {GUIDES.map((g) => (
            <Link key={g.slug} href={`/guides/${g.slug}`} className="group rounded-2xl border border-line bg-surface p-7 shadow-card transition-colors hover:border-line-strong">
              <BookOpenText className="size-5 text-[#8fb3ff]" strokeWidth={1.75} />
              <h2 className="mt-5 text-[18px] font-semibold tracking-tight">{g.title}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">{g.description}</p>
              <p className="mt-5 flex items-center justify-between text-[12.5px] text-subtle">
                <span>{g.readMinutes} min read · Reviewed {new Date(g.reviewed).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
                <ArrowRight className="size-4 text-[#8fb3ff] transition-transform group-hover:translate-x-0.5" />
              </p>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
