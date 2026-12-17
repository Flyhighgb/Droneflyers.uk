import Script from "next/script";

/**
 * Optional cookieless analytics for the public site, using a self-hosted
 * open-source tool such as Umami or Plausible (no licence fee, no consent
 * banner needed because no cookies are set). Off unless both values are set:
 *   NEXT_PUBLIC_ANALYTICS_SCRIPT_URL=https://stats.example.com/script.js
 *   NEXT_PUBLIC_ANALYTICS_SITE_ID=<website id or domain>
 */
export function Analytics() {
  const src = process.env.NEXT_PUBLIC_ANALYTICS_SCRIPT_URL;
  const id = process.env.NEXT_PUBLIC_ANALYTICS_SITE_ID;
  if (!src || !id || !src.startsWith("https://")) return null;
  return <Script src={src} strategy="afterInteractive" data-website-id={id} data-domain={id} />;
}
