import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeatureVisual } from "./feature-visual";
import { Breadcrumbs, Container, Eyebrow, JsonLd } from "./section";
import { FEATURES, type FeatureContent } from "@/lib/content/features";
import { siteConfig } from "@/lib/env";

export function FeaturePage({ feature, path }: { feature: FeatureContent; path: string }) {
  const others = FEATURES.filter((f) => f.slug !== feature.slug).slice(0, 3);
  const crumbs = [
    { href: "/", label: "Home" },
    { href: "/features", label: "Features" },
    { label: feature.name },
  ];
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.label, item: c.href ? `${siteConfig.url}${c.href}` : `${siteConfig.url}${path}` })),
        }}
      />
      <section className="relative overflow-hidden border-b border-line">
        <div className="absolute inset-0 -z-10 bg-hero-glow" aria-hidden />
        <Container className="grid items-center gap-12 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <Breadcrumbs items={crumbs} />
            <div className="mt-8 flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-xl border border-line-strong bg-surface-2 text-[#8fb3ff] shadow-card">
                <feature.icon className="size-5" strokeWidth={1.75} />
              </span>
              <Eyebrow>{feature.eyebrow}</Eyebrow>
            </div>
            <h1 className="mt-5 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] sm:text-[48px]">{feature.headline}</h1>
            <p className="mt-5 text-[16.5px] leading-relaxed text-muted">{feature.summary}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href="/signup">
                  Start for free <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/pricing">See plans</Link>
              </Button>
            </div>
            <p className="mt-4 text-[13px] text-subtle">{feature.plan}</p>
          </div>
          <FeatureVisual slug={feature.slug} />
        </Container>
      </section>

      <section className="py-20">
        <Container>
          <div className="grid gap-4 sm:grid-cols-2">
            {feature.points.map((p) => (
              <div key={p.title} className="rounded-2xl border border-line bg-surface p-6 shadow-card">
                <h2 className="text-[16px] font-semibold">{p.title}</h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{p.body}</p>
              </div>
            ))}
          </div>
          {feature.note && (
            <div className="mt-6 flex gap-3 rounded-2xl border border-brand/25 bg-brand-soft p-5 text-[14px] leading-relaxed text-[#b9cdff]">
              <Info className="mt-0.5 size-4 shrink-0" />
              {feature.note}
            </div>
          )}
        </Container>
      </section>

      <section className="border-t border-line py-20">
        <Container>
          <h2 className="text-[22px] font-semibold tracking-tight">More of FlightDesk</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {others.map((f) => (
              <Link key={f.slug} href={f.slug === "flight-checker" || f.slug === "weather" ? `/${f.slug}` : `/features/${f.slug}`} className="group rounded-2xl border border-line bg-surface p-6 shadow-card transition-colors hover:border-line-strong">
                <f.icon className="size-5 text-[#8fb3ff]" strokeWidth={1.75} />
                <p className="mt-4 font-medium">{f.name}</p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{f.headline}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-[13px] text-[#8fb3ff] group-hover:text-cyan">
                  Learn more <ArrowRight className="size-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

export function featureHref(slug: string) {
  return slug === "flight-checker" || slug === "weather" ? `/${slug}` : `/features/${slug}`;
}
