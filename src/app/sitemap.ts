import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/env";
import { FEATURES } from "@/lib/content/features";
import { GUIDES } from "@/lib/content/guides";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteConfig.url;
  const staticPages = ["", "/flight-checker", "/weather", "/features", "/pricing", "/guides", "/about", "/legal/privacy", "/legal/terms"];
  return [
    ...staticPages.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...FEATURES.filter((f) => !["flight-checker", "weather"].includes(f.slug)).map((f) => ({ url: `${base}/features/${f.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...GUIDES.map((g) => ({ url: `${base}/guides/${g.slug}`, lastModified: g.reviewed, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
