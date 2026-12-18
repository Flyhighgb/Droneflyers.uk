# Deployment

FlightDesk is a standard Next.js app with a Postgres (Supabase) backend. Everything can run on one self-hosted server; nothing depends on a particular cloud.

## 1. Database (Supabase)

Either:
- **Supabase Cloud**: create a project (free tier to start), or
- **Self-hosted Supabase**: follow https://supabase.com/docs/guides/self-hosting/docker.

Then apply the migrations in `supabase/migrations/` in order (`npx supabase link` + `npx supabase db push`, or run the SQL files with `psql`). Run the RLS smoke test against a **staging** copy: `DATABASE_URL=... npm run test:db`.

Auth settings to set in Supabase:
- Site URL: `https://droneflyers.uk`; redirect URLs: `https://droneflyers.uk/auth/callback`, `https://droneflyers.uk/auth/confirm`.
- Custom SMTP so account emails come from your domain (same SMTP server as below).

## 2. Environment

Copy `.env.example` to `.env` and fill it in. `NEXT_PUBLIC_*` values are built into the browser bundle; everything else is server-only and must never be exposed. Minimum for production:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://droneflyers.uk` |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Database / auth |
| `SUPABASE_SECRET_KEY` | Server-only: webhooks, scheduled job, admin, account deletion |
| `WEATHER_PROVIDER=open-meteo` + `OPEN_METEO_URL` (self-hosted) or `OPEN_METEO_API_KEY` | Weather for a paid product |
| `STRIPE_*` | Billing (below) |
| `SMTP_URL` (or `SMTP_HOST`…), `EMAIL_FROM` | Reminder emails |
| `CRON_SECRET` | 32+ random characters, protects the scheduled job |

### Self-hosted weather (Open-Meteo)

`docker-compose.override.yml` on the production server adds a `weather` service (`ghcr.io/open-meteo/open-meteo`) that reads forecast data on demand from Open-Meteo's open-data bucket (`REMOTE_DATA_DIRECTORY=https://openmeteo.s3.amazonaws.com/data/`, CC BY 4.0) and keeps a local disk cache (`CACHE_SIZE`). No API key or paid plan is needed. Point the app at it with:

```
WEATHER_PROVIDER=open-meteo
OPEN_METEO_URL=http://weather:8080/v1/forecast
```

The first forecast for a new area can take 5 to 10 seconds while data is fetched; repeat requests nearby are fast. The service is only reachable inside the Docker network.

## 3. Run the app

```bash
docker compose up -d --build      # web on 127.0.0.1:3000 + hourly reminder job
```

Put Caddy, Traefik or nginx in front for HTTPS. `GET /api/health` returns `{"ok":true}` for uptime checks; the image has a built-in health check. Without Docker: `npm ci && npm run build && node .next/standalone/server.js` (copy `.next/static` and `public` next to it, as the Dockerfile does).

## 4. Stripe

1. Create three Products (Pro, Professional, Teams), each with a monthly and an annual recurring Price in GBP matching `src/lib/plans.ts`. Put the six price IDs in `STRIPE_PRICE_*`.
2. Add a webhook endpoint `https://droneflyers.uk/api/stripe/webhook` for `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`. Put its signing secret in `STRIPE_WEBHOOK_SECRET`.
3. Configure the Customer Portal (Settings → Billing → Customer portal): allow switching between the six prices, updating payment methods, invoices and cancellation at period end.
4. Test end to end in Stripe test mode before switching to live keys.

Until every Stripe variable is set, the billing page says payments aren't switched on and no buttons pretend to work.

## 5. Scheduled reminders

The hourly job is `POST /api/cron/notifications` with `Authorization: Bearer $CRON_SECRET`. The `cron` service in `docker-compose.yml` does this. Alternatives: a system crontab line with curl, or a GitHub Actions `schedule` workflow. The admin panel shows when it last succeeded.

## 6. First admin

After signing up with your own account:

```bash
npm run admin -- grant you@droneflyers.uk
```

(`--env-file=.env.local` is used by the script; point it at production values from a trusted machine.) The admin panel is at `/app/admin` and returns 404 for everyone else.

## 7. Aviation data

Load airspace data as described in [DATA-SOURCES.md](DATA-SOURCES.md), and repeat each AIRAC cycle (28 days). Data older than one cycle is ignored and the checker says so.

## Before going live

- Legal review of terms, privacy notice and data licences (drafts are marked as such).
- Replace the in-memory rate limiter if running more than one app instance (`src/lib/rate-limit.ts`).
- Back up the database (Supabase Cloud does this; self-hosted needs `pg_dump` on a schedule).
