# Aviation and weather data sources

FlightDesk must never fabricate aviation information. This document records what we know about candidate sources and what must be confirmed before anything is shown to users as live.

_Last reviewed: 17 December 2026_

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
| Commercial UTM and drone-data API providers | Aggregated airspace and NOTAM APIs for drone apps. | Commercial terms and coverage to evaluate. |
| CAA Skywise | Publicises some temporary restrictions. | The CAA says it should not be the main source for operational use. Notification feed only, never the sole input. |

Sources consulted: CAA airspace restrictions guidance (caa.co.uk), NATS UAS restriction datasets listing (opennetzero.org).

Stage 2 status: no source is connected. `src/lib/providers/aviation.ts` defines the provider interface. With no provider, airspace and NOTAM sections report **Not checked** and the overall result is **Live checks unavailable**. They are never reported as clear. The demo workspace uses a provider whose findings are all prefixed `SAMPLE:` and say they are not about the chosen location.

## Weather

**Open-Meteo** (`src/lib/providers/weather.ts`, `src/lib/weather/*`). Chosen in Stage 2.

- Enable with `WEATHER_PROVIDER=open-meteo`. The free endpoint (api.open-meteo.com) is for **non-commercial use only**. For a paid product set `OPEN_METEO_API_KEY` (commercial subscription), which switches to customer-api.open-meteo.com. `OPEN_METEO_URL` can point at a self-hosted instance.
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

**MapLibre GL** with **OpenFreeMap** tiles (OpenStreetMap data, attribution shown on the map). No key needed. Set `NEXT_PUBLIC_MAP_STYLE_URL` to use another style, such as MapTiler or OS Maps. The map is a basemap only: it never draws airspace. The MapLibre web worker is copied to `public/vendor/` by `scripts/copy-maplibre-worker.mjs`, which runs on install, dev and build.
