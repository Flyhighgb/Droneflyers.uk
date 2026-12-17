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

## Weather

Requirements: hourly wind, gusts, direction, temperature, precipitation probability, visibility, cloud, sunrise/sunset, issue time; licensed for commercial use. Candidates to evaluate in Stage 2: Met Office Weather DataHub, Open-Meteo (commercial plan required for commercial use), and other commercial providers. No universal "safe wind" thresholds: aircraft assessments use the manufacturer specification or the user's own limits.

## Geocoding and maps

Postcode/address search and map tiles (Mapbox or an equivalent such as MapTiler/OS Data Hub) to be chosen in Stage 2. Public tokens must be URL-restricted.
