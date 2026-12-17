import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowRight, ExternalLink, Info } from "lucide-react";
import { Breadcrumbs, Container, JsonLd } from "@/components/marketing/section";
import { Button } from "@/components/ui/button";
import { GUIDES, getGuide } from "@/lib/content/guides";
import { siteConfig } from "@/lib/env";

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const g = getGuide(slug);
  if (!g) return {};
  return {
    title: g.title,
    description: g.description,
    alternates: { canonical: `/guides/${slug}` },
    openGraph: { type: "article", title: g.title, description: g.description },
  };
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  const reviewed = new Date(guide.reviewed).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const related = GUIDES.filter((g) => g.slug !== slug).slice(0, 2);

  return (
    <article className="py-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: guide.title,
          description: guide.description,
          dateModified: guide.reviewed,
          publisher: { "@type": "Organization", name: "DroneFlyers.uk" },
          mainEntityOfPage: `${siteConfig.url}/guides/${slug}`,
        }}
      />
      <Container className="max-w-3xl">
        <Breadcrumbs items={[{ href: "/", label: "Home" }, { href: "/guides", label: "Drone Guides" }, { label: guide.title }]} />
        <h1 className="mt-8 text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[44px]">{guide.title}</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted">{guide.description}</p>
        <p className="mt-4 text-[13px] text-subtle">
          {guide.readMinutes} min read · Last reviewed {reviewed}
        </p>

        <div className="mt-8 flex gap-3 rounded-xl border border-brand/25 bg-brand-soft p-4 text-[13.5px] leading-relaxed text-[#b9cdff]">
          <Info className="mt-0.5 size-4 shrink-0" />
          This guide is general information, not legal advice. Rules change, so always confirm with the CAA sources linked below before you fly.
        </div>

        <div className="mt-10 space-y-10">
          {guide.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="text-[22px] font-semibold tracking-tight">{s.heading}</h2>
              <div className="mt-4 space-y-4">
                {s.body.map((p, i) => (
                  <p key={i} className="text-[16px] leading-[1.75] text-ink-2">
                    {p}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <section className="mt-12 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-[15px] font-semibold">Official sources</h2>
          <ul className="mt-3 space-y-2">
            {guide.sources.map((src) => (
              <li key={src.url}>
                <a href={src.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[14px] text-[#8fb3ff] hover:text-cyan">
                  {src.label} <ExternalLink className="size-3.5" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line-strong bg-surface-2 p-6 sm:flex-row sm:items-center">
          <div>
            <p className="font-medium">Keep your flying organised</p>
            <p className="mt-1 text-[14px] text-muted">Log flights, manage your drones and plan missions with FlightDesk.</p>
          </div>
          <Button asChild>
            <Link href="/signup">
              Start for free <ArrowRight />
            </Link>
          </Button>
        </div>

        {related.length > 0 && (
          <nav aria-label="Related guides" className="mt-12">
            <h2 className="text-[15px] font-semibold">Related guides</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {related.map((g) => (
                <li key={g.slug}>
                  <Link href={`/guides/${g.slug}`} className="block rounded-xl border border-line bg-surface p-4 text-[14px] hover:border-line-strong">
                    {g.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </Container>
    </article>
  );
}
