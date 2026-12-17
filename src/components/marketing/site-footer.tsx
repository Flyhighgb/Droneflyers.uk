import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { FEATURES } from "@/lib/content/features";
import { siteConfig } from "@/lib/env";

export function SiteFooter() {
  const columns = [
    {
      title: "Product",
      links: [
        { href: "/flight-checker", label: "Flight Checker" },
        { href: "/weather", label: "Weather" },
        { href: "/features", label: "All features" },
        { href: "/pricing", label: "Pricing" },
      ],
    },
    {
      title: "Features",
      links: FEATURES.filter((f) => !["flight-checker", "weather"].includes(f.slug)).map((f) => ({ href: `/features/${f.slug}`, label: f.name })),
    },
    {
      title: "Learn",
      links: [
        { href: "/guides", label: "Drone Guides" },
        { href: "/guides/uk-drone-rules-2026", label: "UK rules in 2026" },
        { href: "/guides/flyer-id-and-operator-id", label: "Flyer ID & Operator ID" },
        { href: "/guides/understanding-uk-airspace-restrictions", label: "Airspace restrictions" },
      ],
    },
    {
      title: "Company",
      links: [
        { href: "/about", label: "About" },
        { href: "/legal/privacy", label: "Privacy" },
        { href: "/legal/terms", label: "Terms" },
        { href: `mailto:${siteConfig.supportEmail}`, label: "Contact" },
      ],
    },
  ];

  return (
    <footer className="border-t border-line bg-surface/40">
      <div className="mx-auto max-w-7xl px-5 py-14 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <Logo />
            <p className="mt-4 max-w-xs text-[13.5px] leading-relaxed text-muted">{siteConfig.tagline} The flight-planning and operations platform for UK drone pilots.</p>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <p className="text-[13px] font-medium text-ink">{col.title}</p>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-[13.5px] text-muted transition-colors hover:text-ink">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-4 border-t border-line pt-6 text-[12.5px] text-subtle md:flex-row md:items-start md:justify-between">
          <p>© {new Date().getFullYear()} DroneFlyers.uk. All rights reserved.</p>
          <p className="max-w-2xl md:text-right">
            FlightDesk helps you find and organise information. It does not grant permission to fly. Always check official UK AIS and CAA sources, obtain take-off and landing permission, and follow the rules for your category before every flight.
          </p>
        </div>
      </div>
    </footer>
  );
}
