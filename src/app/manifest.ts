import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/env";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.shortName,
    description: siteConfig.description,
    start_url: "/app",
    display: "standalone",
    background_color: "#060a13",
    theme_color: "#060a13",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
