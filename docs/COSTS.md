# Running costs: open-source and free choices

Jim asked (17 December 2026) to prefer open source over paid licences wherever possible so FlightDesk stays cheap to run. This is what each part uses and what it costs. Prices and terms change; check each provider before launch.

| Need | Choice | Licence / cost | Paid alternative we avoided |
| --- | --- | --- | --- |
| Web framework, UI | Next.js, React, Tailwind, Radix, Lucide, Recharts, MapLibre, pdf-lib, Zod | Open source (MIT / BSD / Apache) | – |
| Database, auth, file storage | Supabase | Open source (Apache 2.0). Self-host with Docker for the cost of a server, or Supabase Cloud's free tier to start | Firebase, Auth0 |
| Maps | OpenFreeMap tiles (OpenStreetMap data) | Free, no key; can be self-hosted | Mapbox, Google Maps |
| Postcode and place search | postcodes.io | Open source, open data (OGL); can be self-hosted | Google Places |
| Weather | Open-Meteo | Data CC BY 4.0; software AGPLv3. **Self-host for a paid product** (free API is non-commercial) | Met Office DataHub, commercial weather APIs |
| Airspace (official FRZ / ENR 5.1) | NATS UAS restriction datasets (KML/AIXM) | Free to download; confirm NATS terms for commercial reuse | Commercial UTM data feeds |
| Airspace (wider coverage) | openAIP | Free API key; CC BY-NC 4.0, may be used in paid apps with attribution if the data itself isn't sold | Commercial aviation data |
| NOTAMs | None yet | No free feed licensed for automated reuse found | Commercial NOTAM APIs |
| Email | Any SMTP server through nodemailer (MIT) | Self-hosted mail server, or a cheap/free-tier SMTP relay (e.g. Amazon SES at cents per thousand) | SendGrid / Postmark paid plans |
| Scheduled reminders | Plain HTTP endpoint + any cron (docker-compose `cron` service, system cron, GitHub Actions schedule) | Free | Hosted job schedulers |
| Analytics (optional) | Umami or Plausible, self-hosted, cookieless | Open source (MIT / AGPL); no cookie banner needed | Google Analytics (needs consent), paid analytics |
| Hosting | Docker image (`Dockerfile`, `docker-compose.yml`) on any VPS | From a few pounds a month | Platform lock-in |
| CI | GitHub Actions (`.github/workflows/ci.yml`) | Free minutes on GitHub plans | – |
| Payments | Stripe | **No licence or monthly fee**, per-transaction fees only (UK cards around 1.5% + 20p; check Stripe's current pricing) | – |

## What still costs money

- **A server** for the app, Supabase (if self-hosted) and Open-Meteo (if self-hosted). One mid-sized VPS can run all three at launch scale; Open-Meteo needs disk for the weather models you download.
- **Stripe fees** on each payment.
- **Email sending** if you use a relay rather than your own mail server (deliverability from a self-hosted server is harder).
- **Legal review** of the terms, privacy notice and data licences. Not optional, but a one-off.

## Notes

- Open-source licences here impose no fees. AGPL (Open-Meteo, Plausible) only asks you to publish changes you make to *that* software if you run a modified copy as a service; FlightDesk talks to them over HTTP and its own code is unaffected.
- openAIP is community-maintained. It is useful for coverage but is not an official source; the official NATS FRZ data should be loaded alongside it.
