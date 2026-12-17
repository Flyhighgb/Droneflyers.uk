# DroneFlyers FlightDesk

**Plan smarter. Fly safer. Work professionally.**

FlightDesk is a SaaS platform for UK drone pilots, from recreational flyers to commercial operators: flight checks, drone-specific weather, mission planning, a digital logbook, fleet, battery and maintenance tracking, and a business hub. This repository holds the public website (droneflyers.uk) and the logged-in application (`/app`).

> FlightDesk never fabricates aviation data. Live data, sample data and missing data are always labelled, and no result is ever presented as permission to fly.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, React 19, TypeScript) |
| Styling | Tailwind CSS 4 with design tokens in `src/app/globals.css` |
| UI | Radix primitives, Lucide icons, Geist font, Recharts |
| Auth & data | Supabase Auth, Postgres with Row Level Security, Storage |
| Validation | Zod (server actions) |
| Billing | Stripe Checkout, Customer Portal and webhooks |
| Email | Any SMTP server via nodemailer |
| Maps / weather / aviation data | OpenFreeMap, Open-Meteo (self-hostable), postcodes.io; airspace from NATS KML or openAIP via the importer |

## Running locally

```bash
npm install
cp .env.example .env.local   # leave Supabase blank for the demo workspace
npm run dev                  # http://localhost:3000
```

**Without Supabase**, `/app` runs as a clearly labelled *demo workspace* with sample data and sign-up is switched off.

**With a local Supabase** (needs Docker):

```bash
npx supabase start          # applies supabase/migrations, starts Mailpit on :54324
# copy the printed URL, publishable key and secret key into .env.local
npm run dev
```

Verification and password-reset emails are caught by Mailpit at http://127.0.0.1:54324.

## Aviation data

Airspace and NOTAM checks use licensed data you import yourself; none is bundled. See [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md):

```bash
npm run import:aviation -- airspace airspace.geojson --source "<source>" --licence "<agreement ref>" --cycle <AIRAC>
npm run import:aviation -- notams notams.json --source "<source>" --licence "<agreement ref>"
```

Free datasets can be converted first: `npm run convert:airspace -- kml <file>` (NATS UAS restrictions) or `npm run convert:airspace -- openaip --fetch GB` (needs a free openAIP key).

## Billing, email, admin and deployment

- Billing: set the `STRIPE_*` variables (see `.env.example`); Settings → Plan and billing.
- Reminder emails: set `SMTP_URL` and `EMAIL_FROM`, and call `/api/cron/notifications` hourly with `CRON_SECRET`.
- Admin panel: `npm run admin -- grant you@example.com`, then open `/app/admin`.
- Deploy: `docker compose up -d --build`. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/COSTS.md](docs/COSTS.md) for the open-source / low-cost choices.

## Checks

```bash
npm run typecheck
npm run lint
npm test                                   # unit tests (Vitest)
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres npm run test:db   # RLS smoke test
npm run build
```

## Project layout

```
src/
  app/
    (marketing)/      Public site: home, features, pricing, guides, legal (static, indexable)
    (auth)/           Log in, sign up, verify email, forgot/reset password + server actions
    auth/             Supabase callback, token confirm and sign-out route handlers
    app/              Logged-in application (dynamic, noindex)
    robots.ts, sitemap.ts
  components/
    ui/               Design-system primitives (Button, Card, Badge, Input, Dialog, …)
    marketing/        Website sections and illustrations
    app/              App shell: sidebar, top bar, search, notifications, user menu
    dashboard/        Dashboard widgets and charts
  lib/
    supabase/         Browser, server, proxy and service-role clients + DB types
    plans.ts          Subscription tiers, prices and feature gates (mirrors the DB)
    workspace.ts      Resolves the signed-in user, organisation and plan per request
    data/             Server-side data loaders
    demo/             Sample data (always labelled)
    content/          Website copy: features, FAQs, guides
  proxy.ts            Session refresh + optimistic route protection
supabase/
  migrations/         Schema, RLS, triggers, storage buckets
  tests/              SQL RLS smoke test
docs/                 Architecture, data sources, stage reports
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for security and data design, [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md) for the aviation and weather data plan, and [docs/STAGES.md](docs/STAGES.md) for build progress.
