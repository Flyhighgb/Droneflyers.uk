import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { FeaturePage } from "@/components/marketing/feature-page";
import { FEATURES, getFeature } from "@/lib/content/features";

const TOP_LEVEL = new Set(["flight-checker", "weather"]);

export function generateStaticParams() {
  return FEATURES.filter((f) => !TOP_LEVEL.has(f.slug)).map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({ params }: PageProps<"/features/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const f = getFeature(slug);
  if (!f) return {};
  return { title: `${f.name} for drone pilots`, description: f.summary, alternates: { canonical: `/features/${slug}` } };
}

export default async function Page({ params }: PageProps<"/features/[slug]">) {
  const { slug } = await params;
  if (TOP_LEVEL.has(slug)) permanentRedirect(`/${slug}`);
  const feature = getFeature(slug);
  if (!feature) notFound();
  return <FeaturePage feature={feature} path={`/features/${slug}`} />;
}
