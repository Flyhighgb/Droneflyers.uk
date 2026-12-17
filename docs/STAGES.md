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

**Not yet built** (shown in the app as "Arrives in Stage N" with an explanation): flight checker, weather, logbook and drones (Stage 2); missions and live aviation data (Stage 3); batteries, maintenance, business hub, documents (Stage 4); Stripe, admin panel (Stage 5).
