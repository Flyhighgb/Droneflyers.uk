import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
  // Browsers ignore HSTS over plain http, so this is safe in local development.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  // A full script CSP would need nonces on every page; these directives block
  // framing, plugins and <base> hijacking without that cost.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.stripe.com https://billing.stripe.com" },
];

const nextConfig: NextConfig = {
  // Cache Components is left off for now: every authenticated page reads the
  // Supabase session cookie, so those routes are dynamic anyway. Revisit when
  // the public site grows enough to benefit from partial prerendering.
  cacheComponents: false,
  poweredByHeader: false,
  // Self-contained server bundle for the Docker image (see Dockerfile).
  output: "standalone",
  experimental: {
    // Aircraft photos are uploaded through a server action (validated to 5 MB).
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
