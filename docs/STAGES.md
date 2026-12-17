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
