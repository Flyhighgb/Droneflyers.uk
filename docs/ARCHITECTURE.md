# Architecture

## Tenancy model

Every user gets a **personal organisation** on sign-up (`handle_new_user` trigger): a profile, an `organisations` row, an `owner` membership and a `free` subscription. All operational data (drones, batteries, maintenance, locations, missions, flight logs, flight checks, customers, jobs, documents) carries `organisation_id`. Teams plans add more `memberships` to the same organisation, so moving from solo to team needs no data migration.

Roles: `owner`, `admin`, `pilot` (read/write), `viewer` (read only).

## Security

- **Row Level Security** on every table. Helper functions (`is_org_member`, `can_write_org`, `is_org_admin`, `is_platform_admin`) are `security definer` with a fixed `search_path`.
- **Plan enforcement in the database.** `org_has_feature()` gates writes to Pro/Professional modules in RLS policies; `enforce_org_limit()` triggers enforce numeric limits (1 drone and 3 saved locations on Free). Reads stay allowed after a downgrade so users never lose access to their records. `src/lib/plans.ts` mirrors these rules for the UI only.
- **Subscriptions are read-only to users**; only the service role (Stripe webhooks, Stage 5) writes them. `stripe_events` is the idempotency ledger.
- **Platform admins** live in `platform_admins`, writable only with the service role.
- **Profiles**: column-level grants restrict which columns a user can update.
- **Flight checks are immutable** (insert + select only) so the record of what was shown, from which source and when, can't be edited later.
- **Audit trail**: `write_audit_log()` triggers record inserts, updates and deletes on operational tables, subscriptions and memberships.
- **Storage**: private buckets; object paths must begin with the organisation id and policies check membership.
- **Auth**: Supabase Auth with email verification; `getUser()` (server-validated) is used for every protected page and action, never just the cookie. The proxy refreshes sessions and redirects optimistically; pages re-check.
- **Server actions** validate input with Zod, rate-limit auth and sensitive actions, re-authenticate before password change and account deletion, and use generic messages to avoid account enumeration.
- **Open-redirect protection** on every `next` parameter (`safeNextPath`).
- **Secrets**: only `NEXT_PUBLIC_*` values reach the browser. The service-role key is used only in `src/lib/supabase/admin.ts` (`server-only`).
- **Headers**: `X-Frame-Options: DENY`, `nosniff`, strict referrer policy, permissions policy; `/app` is `noindex` via header and metadata and disallowed in robots.txt.

## Rendering

The public site is static (fast, indexable). Everything under `/app` is dynamic and per-user. Cache Components is disabled for now (see `next.config.ts`).

## Demo and sample data

- With no Supabase configuration, `/app` is a **demo workspace**: a banner on every page, sample data everywhere, saving disabled.
- Signed-in users with an empty account can **preview with sample data** (`/app?sample=1`), labelled on every card. Nothing is written.
- Sample data lives only in `src/lib/demo/` and uses fictional aircraft and places.

## International expansion

Profiles, organisations, locations, customers and reference data carry `country_code`; profiles carry `locale`, `timezone` and `unit_system`. Aviation reference tables (`airspace_data`, `notams`) are keyed by `source` and `country_code`, so additional national data providers plug in alongside UK AIS.

## Billing and admin (Stage 5)

- Plans change only through the Stripe webhook (signature-verified, service role) or a platform admin's complimentary grant (audit-logged). The browser never writes `subscriptions`.
- `org_tier()` counts paid tiers while the subscription is active, trialing or past due; anything else is Free. Feature gates and limits read it inside RLS, so a downgrade takes effect everywhere at once while data stays readable.
- Platform admins live in `platform_admins` (service role only). The admin panel checks membership through the user's own session before using the service-role client, and returns 404 otherwise. Admin-only SQL functions (`admin_overview`, `admin_users`, `refresh_all_notifications`) are executable by the service role only.

## Known limitations (Stage 1)

- The in-memory rate limiter is per server instance. Use a shared store (Postgres or a self-hosted Redis) before running more than one instance.
- Account deletion requires `SUPABASE_SECRET_KEY`, and cancels any Stripe subscription first (Stage 5).
- Database types in `src/lib/supabase/types.ts` are hand-maintained until a hosted project exists to generate them from.
