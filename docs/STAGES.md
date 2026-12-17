# Build stages

## Stage 1 — complete (17 December 2026)

**Built**
- Design system: tokens (navy/charcoal surfaces, electric blue + cyan accents, status colours, light paper surfaces), Geist type, Lucide icons, Radix-based primitives, data-source badges (Live / Sample data / Not connected), empty states.
- Public website: homepage with all 13 briefed sections, interactive product preview, Flight Checker and Weather pages, Features index + 4 feature pages, Pricing (monthly/annual), 4 UK drone guides with CAA sources, About, draft Privacy and Terms. SEO: titles, descriptions, canonicals, Open Graph, sitemap.xml, robots.txt, JSON-LD (SoftwareApplication, FAQPage, BreadcrumbList, Article, Product), breadcrumbs.
- Authentication (Supabase): sign up with email verification, log in, sign out, forgot/reset password, resend verification, change password (re-auth), update profile, delete account (re-auth + typed confirmation).
- Application shell: collapsible sidebar, mobile navigation sheet, top bar, ⌘K search, notification centre, user menu, demo banner.
- Dashboard: welcome, plan, key figures, quick flight check, weather summary, flights over time, hours by month, activity by aircraft, upcoming missions, recent flights, battery health, maintenance reminders, notifications; onboarding for new accounts; customisable widgets (saved per user); sample-data preview.
- Notifications page and preferences. Settings page.
- Database: full schema for all briefed tables, RLS, plan limits and feature gates in SQL, audit triggers, private storage buckets, sign-up bootstrap.

**Verified**
- Migrations apply on a local Supabase stack.
- SQL RLS smoke test: tenant isolation, plan limits, feature gates, no self-upgrade, no self-admin, audit visibility.
- Browser end-to-end test against local Supabase: every auth and settings flow above.
- Unit tests, typecheck, lint, production build. 38 internal URLs crawled with no broken links; no horizontal overflow at 360px and 768px.

**Not yet built** at the end of Stage 1: flight checker, weather, logbook and drones (Stage 2); missions and live aviation data (Stage 3); batteries, maintenance, business hub, documents (Stage 4); Stripe, admin panel (Stage 5).

## Stage 2 — complete (17 December 2026)

**Built**
- Drones: add, edit, archive, restore, mark in maintenance, delete (with confirmation). Photo upload to private storage (JPEG/PNG/WebP, 5 MB). Classification with live Flyer ID / Operator ID requirements from the CAA mass table. Manufacturer specs (with source) and the pilot's own operating limits. Profile page with flight history and totals. Free plan: one active drone, enforced by the database.
- Logbook: add, edit, delete flights (UK time, duration, aircraft, location, purpose, pilot, weather, notes). Totals, monthly hours chart, hours by aircraft, filters. CSV and PDF export (Pro and above, refused by the server on Free with 403). Free shows the latest 50 flights; nothing is deleted.
- Weather: Open-Meteo provider (off until configured), location search, use my location, map picking, saved locations (3 on Free, enforced by the database). Free: current conditions and daily summary. Pro: hourly wind/gust and precipitation charts, wind at 80/120 m, model-agreement confidence, comparison with the selected aircraft's limits, daylight hours within limits.
- Flight checker: location, date/time (UK), aircraft and height. Briefing sections for airspace, temporary restrictions/NOTAMs, take-off and landing site, landowner permission, operational requirements (120 m limit, IDs, night and green light, aircraft status), regulatory permissions and weather. Every live check is stored with location, time, aircraft, height, sources with retrieval times, outcome, warnings and weather. Check history and re-run.
- Dashboard: onboarding links to add a drone and log a flight; quick check passes the place to the flight checker; weather card shows live data for the first saved location when configured.

**Verified**
- 35 unit tests (forecast parsing, confidence, aircraft assessment, briefing rules, sun times, UK time conversion, CSV safety).
- Browser end-to-end test against local Supabase, with stand-in weather and postcode servers (the real hosts are not reachable from the build environment): every flow above, including database-enforced plan limits and Pro gating. Stage 1 end-to-end test re-run and passing.
- Demo workspace pages: sample labelling, no horizontal overflow at 360px.

**Not yet connected**: live UK airspace and NOTAM data (Stage 3). Open-Meteo, postcodes.io and OpenFreeMap have not been called from the build environment; their parsers are tested against documented response formats.

## Stage 3 — complete (17 December 2026)

**Built**
- Mission planner (Pro, enforced by RLS): drafts and planned missions with place, UK time, duration, height, aircraft, objectives, notes and an editable checklist (starter list provided, clearly not a substitute for an operations manual). Upcoming / drafts / past views grouped by day. Mission page with map, checklist ticking, pre-flight check linked to the mission, warnings when a check is too early or the mission time has changed, cancel / draft / plan / delete, and "Complete and log flight", which creates a linked logbook entry to review.
- Aviation data: import script with validation for licensed airspace (GeoJSON) and NOTAM data; bounding-box lookups; point-in-polygon, circle and distance checks; vertical limits and validity periods; data freshness rules. Flight checker and briefings use the data automatically once loaded and fresh.
- Briefings: PDF export for a flight check and a full mission briefing (mission, check sections, sources, checklist, disclaimer). Pro and above, refused by the server on Free.
- Dashboard upcoming missions link to each mission.

**Verified**
- 49 unit tests, including geometry, airspace and NOTAM evaluation, freshness and import validation.
- Migrations apply from scratch (`supabase db reset`); RLS smoke test passes.
- Browser end-to-end test against local Supabase with fictional test data: Free blocked in UI and database; users can't write aviation data; mission validation; checklist persistence; checks with no data, with imported data (FRZ restriction and NOTAM caution), and with out-of-date NOTAM data (not used); PDFs; completion to logbook; draft rules; delete. Stage 2 end-to-end test re-run and passing. No horizontal overflow at 360px on the new pages.

**Not yet connected**: a licensed UK airspace and NOTAM source. No data is bundled.

## Stage 4 — complete (17 December 2026)

**Built**
- Battery management (Pro): batteries linked to aircraft with label, serial, capacity, purchase date, charge cycles and condition. Quick "add 1 cycle" and "set count". Retire or replace (with the replacement linked, and optionally logged as maintenance). Statistics and reminders come only from what the pilot records: their own cycle threshold and next-check date. FlightDesk never reads battery telemetry and sets no default cycle limit.
- Maintenance (Pro): inspections, propeller and battery replacements, repairs, firmware updates, calibration and equipment issues, linked to an aircraft and/or battery, with cost and notes. Either record completed work or plan work with a due date. Repeating tasks schedule the next occurrence when marked done. To-do view groups overdue / due in 7 days / later; history and per-aircraft filter.
- Notifications: `refresh_notifications()` (SQL, security definer) creates in-app reminders only from verified conditions in the user's own records: maintenance due within 7 days or overdue, battery threshold or check date reached, planned missions within 24 hours, scheduled jobs within 48 hours. Each condition is deduplicated and the user's in-app preferences are respected. Users can't insert notifications themselves.
- Business Hub (Professional): customers (contact details, address, notes, job history and quoted value of completed jobs) and jobs (customer, status from enquiry to completed/cancelled, UK-time schedule, site via the map picker, aircraft, requirements, notes, quote). Plan a mission from a job (prefilled and linked). Deliverables upload straight from the browser to the private `documents` bucket (up to 50 MB; PDF, images, CSV, TXT, ZIP, MP4, KML, DOCX, XLSX) and download through five-minute signed links.
- Documents (Professional): six built-in templates (site assessment, risk assessment with a scored hazard register, pre-flight checklist, operational notes, post-flight report, client report). Built-ins are read-only; "Customise" makes an editable copy. Template editor for sections and fields (text, long text, date, number, yes/no/N/A, checkbox, choice list, risk register). Documents snapshot the template's fields, link to a job, mission and/or aircraft, save as draft, mark final, reopen, archive, and export to PDF. Every template and PDF says templates don't automatically meet every regulatory requirement or replace the operator's approved procedures.
- Drone profiles now show real batteries, maintenance and documents (with aircraft file upload); dashboard battery and maintenance widgets link through.
- Migration `20261217000400_business.sql`: battery reminder fields, maintenance repeat interval, indexes, wider document file types, storage uploads to `documents` gated on the Professional plan, the notification function, and the system template seed.

**Verified**
- 62 unit tests (battery reminders and statistics, maintenance due states, money parsing, template validation, value sanitising, risk scoring, system templates matching the migration seed).
- Migrations apply from scratch; RLS smoke test extended for Stage 4 (plan gates, read-only system templates, notification creation, deduplication, preferences, no forged notifications, tenant isolation) passes.
- Browser end-to-end test against local Supabase covering Free / Pro / Professional gating in UI, database and storage; batteries, maintenance, customers, jobs, uploads and signed downloads, risk assessment to PDF, template customisation, tenant isolation and deletes. Stage 1–3 end-to-end tests re-run and passing. Demo workspace check across all new pages, desktop and 360px, with no overflow.

**Limitations**: email delivery of notifications needs an email provider (in-app works). Notifications are created when the user opens the app, not by a background job; a scheduled job can call the same function in Stage 5.

## Stage 5 — complete (17 December 2026)

**Open-source review first** (Jim's request): see [COSTS.md](COSTS.md). Free airspace data can now be loaded from the official NATS UAS restriction KML and from openAIP through `scripts/convert-airspace.mjs` (cautious height conversion, full importer validation). Open-Meteo can be self-hosted to avoid the commercial weather API. Email goes over plain SMTP (nodemailer) to any provider or a self-hosted server. Optional cookieless analytics through self-hosted Umami or Plausible. Deployment is a Docker image plus docker-compose, with Supabase Cloud or self-hosted Supabase.

**Built**
- Billing with Stripe (no licence fee): Settings → Plan and billing. Owners/admins choose Pro, Professional or Teams, monthly or annual, through Stripe Checkout; existing subscribers manage plan changes, cards, invoices and cancellation in the Stripe Customer Portal. A plan picked on the pricing page carries through sign-up and email verification to checkout. Without every Stripe setting the page says payments aren't switched on and the buttons are disabled.
- Webhook `/api/stripe/webhook`: signature verified, idempotent (stored event ids), writes plans only with the service role. Handles subscription created/updated/deleted/paused/resumed and checkout completion; past-due keeps access during Stripe's retries; cancellation returns the workspace to Free with records kept and readable. Unknown prices are recorded for admins and retried. Owners get in-app (and by default email) notices for plan changes, failed payments and plan end.
- Access control stays in the database: users can't change their own plan, write Stripe events or call the admin/job functions (RLS smoke test). Account deletion cancels any Stripe subscription first.
- Admin panel `/app/admin` (platform admins only, 404 for everyone else): overview (users, sign-ups, active users, paying and complimentary workspaces, estimated MRR from list prices, failed payments, email queue, usage), user search with complimentary plan grant/remove (audit logged with the admin as actor), integration health (healthy / stale / failing / not configured with last error), server configuration checklist, recent Stripe events, and the audit log with table filter. First admin: `npm run admin -- grant <email>`.
- Scheduled reminders: `/api/cron/notifications` (Bearer `CRON_SECRET`) runs `refresh_all_notifications()` for every user, then emails new reminders as one escaped digest per user to those who chose email. Users can now pick email-only reminders (hidden in-app). Each email is sent once; failures retry up to five times.
- SEO: generated Open Graph image, web manifest, canonical URLs only on public pages (auth pages noindex without a canonical), sitemap and structured data as before. Security headers add HSTS and a CSP blocking framing, plugins and base-URI hijacking.
- Deployment: `Dockerfile` (standalone Next.js server, non-root, health check), `docker-compose.yml` (web + hourly cron), `/api/health`, GitHub Actions CI (typecheck, lint, tests, build), [DEPLOYMENT.md](DEPLOYMENT.md). Migration `20261217000500_launch.sql`.

**Verified**
- 73 unit tests (price mapping, billing readiness, Stripe status mapping, integration health, MRR, intervals, email escaping and preferences, openAIP and KML converters through the importer's validation).
- Migrations apply from scratch; RLS smoke test extended for Stage 5 passes.
- Browser end-to-end test against local Supabase with a local Stripe stand-in: checkout parameters, signed and unsigned webhooks, duplicates, past due, unknown price, plan change and cancel at period end, portal, downgrade keeping data, pricing → sign-up → verification → billing, scheduled job with real SMTP delivery to the local mail catcher, admin panel actions and audit, account deletion cancelling Stripe, SEO endpoints and headers, 360px layouts. Stages 1–4 end-to-end tests and the demo workspace checks re-run and pass. The standalone server build was run and served pages and assets.

**Not verified here**: real Stripe (its API isn't reachable from the build environment; the same SDK calls were exercised against a stand-in), the Docker image build itself, and live openAIP / NATS downloads (converters tested with sample files).

