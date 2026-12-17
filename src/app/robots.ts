import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/auth", "/reset-password", "/verify-email"] }],
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
