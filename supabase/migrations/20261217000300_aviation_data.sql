-- =====================================================================
-- Stage 3: aviation data lookups
-- Bounding boxes let the app fetch only airspace near a flight. Data is
-- written by the import script with the service role; users can read it.
-- =====================================================================

alter table public.airspace_data
  add column if not exists min_lat double precision,
  add column if not exists min_lon double precision,
  add column if not exists max_lat double precision,
  add column if not exists max_lon double precision;

create index if not exists airspace_bbox_idx on public.airspace_data (min_lat, max_lat, min_lon, max_lon);
create index if not exists notams_validity_idx on public.notams (country_code, valid_to);
create unique index if not exists notams_source_id_idx on public.notams (source, notam_id);

-- Freshness windows. Airspace follows the 28-day AIRAC cycle; NOTAMs change
-- constantly, so an hours-old NOTAM load is treated as unavailable.
update public.integration_status set stale_after = interval '28 days' where key = 'uk-airspace';
update public.integration_status set stale_after = interval '3 hours' where key = 'uk-notam';
