# Aviation and weather data sources

FlightDesk must never fabricate aviation information. This document records what we know about candidate sources and what must be confirmed before anything is shown to users as live.

_Last reviewed: 17 December 2026 (Stage 5 open-source review)_

## Rules for every source

1. Licence confirmed in writing for commercial use in a paid product.
2. Every result stores `source`, `retrieved_at`, validity (`valid_from`/`valid_to`, AIRAC cycle) and is shown to the user.
3. Stale data is flagged (`integration_status.stale_after`) and the check falls back to "unavailable", never to a guess.
4. A "no restriction identified" result always says it describes the available data only, and lists take-off/landing permission, landowner permission and operational requirements as separate checks.

## UK airspace and restrictions

| Candidate | What it offers | Status / to confirm |
| --- | --- | --- |
| NATS UK AIS / UK AIP ENR 5.1 | The CAA calls UK AIS the primary source for airspace restrictions. ENR 5.1 lists restrictions applying to unmanned aircraft, including aerodrome Flight Restriction Zones. | Format, update mechanism and licence for automated commercial reuse to be confirmed with NATS. |
| NATS "UAS Airspace Restrictions – Digital Datasets" | Digital datasets of ENR 5.1 UAS restrictions, aligned to AIRAC cycles. Listed on Open Net Zero. | Listing shows licence and update frequency as unknown. Must contact NATS before use. |
| NATS pre-flight NOTAM / PIB | Temporary restrictions and NOTAMs. | Access route and licence for automated use to be confirmed. |
| **openAIP** (free, community) | Worldwide airspace (CTR, ATZ, danger, restricted, prohibited and more) as GeoJSON polygons through a free API key. | Licence CC BY-NC 4.0. openAIP's site says the data may be included in paid apps with attribution, as long as the data itself isn't sold (for example as a paid data update). Community-maintained, so not an official source. Converter ready: `npm run convert:airspace -- openaip`. |
| Commercial UTM and drone-data API providers | Aggregated airspace and NOTAM APIs for drone apps. | Paid. Only worth it if the free routes above can't be used. |
| CAA Skywise | Publicises some temporary restrictions. | The CAA says it should not be the main source for operational use. Notification feed only, never the sole input. |

Sources consulted: CAA airspace restrictions guidance (caa.co.uk), NATS UAS restriction datasets listing (opennetzero.org).

### Cheapest route: free datasets (Stage 5)

To keep costs down, FlightDesk can load two free airspace datasets instead of a paid feed. Both go through the same importer and validation, and the flight checker shows the source name, AIRAC cycle and licence with every result.

1. **NATS UAS restriction zones** (official, ENR 5.1 including aerodrome FRZs, KML/AIXM, updated each AIRAC cycle). Download the KML from the NATS AIS digital datasets page, check the NATS terms for your use, then:
   ```bash
   npm run convert:airspace -- kml uas-restrictions.kml --category FRZ > frz.geojson
   npm run import:aviation -- airspace frz.geojson --source "NATS UAS restrictions" --licence "<NATS terms ref>" --cycle 2601
   ```
2. **openAIP** (community, wider airspace coverage). Get a free API key at openaip.net, then:
   ```bash
   OPENAIP_API_KEY=... npm run convert:airspace -- openaip --fetch GB > openaip.geojson
   npm run import:aviation -- airspace openaip.geojson --source "openAIP (community data)" --licence "CC BY-NC 4.0 (openAIP)" --cycle 2601
   ```
   Credit openAIP wherever its data is shown (the source label on every check does this).

**Heights.** These datasets often give limits above mean sea level or as flight levels, while FlightDesk compares with height above ground. Converting properly needs terrain data, so the converter is deliberately cautious: non-ground lower limits are lowered by the highest UK terrain (1,345 m), plus 600 m for flight levels, and upper limits are kept as published. That can flag airspace that is really above you, but should not miss airspace you are in.

**What stays unsolved for free:** NOTAMs. NATS publishes them through its pre-flight information service, but there is no free feed licensed for automated reuse that we could confirm. Without NOTAM data the checker still says **Live checks unavailable** for NOTAMs and never reports "no restriction" overall. Pilots must check NOTAMs themselves (the briefing says so).

### Drone zones on the map

Once airspace data is loaded, every map in the app (Flight checker, briefings, missions and the **Drone zones map** page at `/app/drone-zones`) draws the zones from the same `airspace_data` table, via `GET /api/airspace?bbox=west,south,east,north` (signed-in users only; `src/lib/aviation/zones.ts`):

- **Red:** Flight Restriction Zones, prohibited, restricted, danger and temporary restricted areas.
- **Amber:** control zones, aerodrome traffic zones and temporary reserved areas.
- **Grey:** other airspace.

Tapping a zone shows its name, type, height limits and source. The same freshness rule applies as for checks: stale or missing data is never drawn, and the key says why. Areas with no zone are never shown as "clear", and NOTAMs are not drawn. Zones load from zoom level 7 upwards (about a county at a time). The demo workspace shows made-up `SAMPLE` zones in the Peak District.

### How licensed data gets into FlightDesk (Stage 3)

Load data with the import script (it uses the server-only secret key):

```bash
npm run import:aviation -- airspace airspace.geojson --source "NATS UK AIS" --licence "<agreement ref>" --cycle 2601 --valid-from 2026-01-22 --valid-to 2026-02-19
npm run import:aviation -- notams notams.json --source "<provider>" --licence "<agreement ref>"
```

- The file format is documented at the top of `scripts/import-aviation.mjs`. Every record is validated (category, name, closed polygons or circles with a radius, limits, dates); if any record fails, nothing is written and the error is recorded in `integration_status`.
- A successful load marks `uk-airspace` / `uk-notam` as configured and fresh. The flight checker then reads that data (`src/lib/providers/aviation.ts`, evaluated in `src/lib/aviation/evaluate.ts`).
- **Freshness:** airspace data older than 28 days (one AIRAC cycle) or NOTAM data older than 3 hours is not used; those sections show **Not checked** with the reason. Records outside their validity period are ignored.
- **Findings:** inside a Flight Restriction Zone, prohibited, restricted, danger area or RA(T) at an overlapping height → **Restriction identified**. Inside other airspace (CTR, ATZ, TRA) → **Caution**. Restrictive airspace within 1 km → **Caution** (a reporting distance, not a legal buffer). Airspace starting above the planned height → info. NOTAMs covering the location during the flight window → **Caution**, with their full text.
- **No identified restriction in the available data** is only possible when both airspace and NOTAM data are live and fresh, and the wording still says it is not a permission to fly.
- Users can read the data but only the service role can write it (RLS). Set `AVIATION_DATA=off` to switch live lookups off.

Without data, airspace and NOTAM sections report **Not checked** and the overall result is **Live checks unavailable**. The demo workspace uses a provider whose findings are all prefixed `SAMPLE:`.

## Weather

**Open-Meteo** (`src/lib/providers/weather.ts`, `src/lib/weather/*`). Chosen in Stage 2.

- Enable with `WEATHER_PROVIDER=open-meteo`. The free endpoint (api.open-meteo.com) is for **non-commercial use only**. A paid product has two options:
  - **Self-host (no licence fee):** Open-Meteo is open source (AGPLv3) and publishes a Docker image. Run it on your own server, download the UK models you need (UKMO, ECMWF), and set `OPEN_METEO_URL` to your instance. FlightDesk only calls it over HTTP; if you change Open-Meteo itself, the AGPL asks you to publish those changes. Keep the CC BY 4.0 attribution. Costs: a small server and disk for the model data (have this checked by your adviser along with the other licences).
  - **Commercial API:** set `OPEN_METEO_API_KEY`, which switches to customer-api.open-meteo.com. Simplest, but a monthly fee.
- Data licence: CC BY 4.0. Attribution "Weather data by Open-Meteo.com (CC BY 4.0)" is shown wherever forecast data appears, with the retrieval time (from the response `Date` header; responses are cached for 15 minutes).
- Variables: hourly temperature, precipitation probability and amount, cloud cover, visibility, wind at 10/80/120 m, wind direction, gusts and weather code; daily sunrise and sunset.
- Forecast confidence: a second request compares 10 m wind from `ukmo_seamless` and `ecmwf_ifs025`. Spread of 5 km/h or less is High, 10 km/h or less is Medium, more is Low. This describes forecast certainty, not safety.
- Aircraft assessment uses the pilot's own limits first, then manufacturer figures the pilot entered. With neither, the result is "Not assessed". There are no default wind limits.
- Alternative for later: Met Office Weather DataHub (UK-specific, commercial terms).

## Sunrise, sunset and night

Calculated locally from the standard solar-position equations (`src/lib/sun.ts`), so daylight is shown even without a weather feed. Night follows the Air Navigation Order definition: from 30 minutes after sunset to 30 minutes before sunrise.

## Geocoding

**postcodes.io** (`src/lib/providers/geocode.ts`): postcodes, outcodes and place names (ONS and OS Open Names data, Open Government Licence). UK only, no key needed. Calls go through `/api/geocode` (rate-limited to 60 per minute per IP). Set `GEOCODER=off` to disable it, or `POSTCODES_IO_URL` to use a self-hosted instance. Users can also type decimal coordinates or click the map.

## Maps

**MapLibre GL** with **OpenFreeMap** tiles (OpenStreetMap data, attribution shown on the map). No key needed. Set `NEXT_PUBLIC_MAP_STYLE_URL` to use another style, such as MapTiler or OS Maps. Every map draws the drone zones described above (see "Drone zones on the map"). The MapLibre web worker is copied to `public/vendor/` by `scripts/copy-maplibre-worker.mjs`, which runs on install, dev and build.


## Official UK drone zones (NATS)

FlightDesk loads the NATS "UAS Airspace Restrictions" digital dataset (UK AIP
ENR 5.1): aerodrome Flight Restriction Zones, prisons and other UAS
restriction zones, danger and prohibited areas. It is free, needs no account,
and is published every 28 days (AIRAC) at
https://nats-uk.ead-it.com/cms-nats/opencms/en/Publications/digital-datasets/

- Terms: NATS AIS terms and conditions. Allowed inside a paid product when
  materially transformed into a value-added service (our map and flight
  checker); the raw files must not be resold or redistributed. The operator is
  responsible for accuracy and currency and indemnifies NATS against claims
  relating to the product. Accepted by the owner on 2026-12-18.
- Loader: `deploy/refresh-nats-airspace.sh`, installed on the server as
  `/usr/local/bin/flightdesk-refresh-nats` and run daily at 06:15 from
  `/etc/cron.d/flightdesk-nats`. It picks the newest dataset already in force,
  checks NATS's SHA-256, converts it with `convert-airspace.mjs nats` and
  imports it. A cycle stays loaded until the next one replaces it.
- Categories: EGP prohibited, EGD danger, EGRnUnnnX aerodrome FRZ part,
  other EGR restricted. Heights are read from each zone (AMSL and flight-level
  lower limits are lowered conservatively, as for openAIP).
