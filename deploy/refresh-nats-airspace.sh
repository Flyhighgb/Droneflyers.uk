#!/bin/sh
# Loads the official NATS UK drone restriction zones (UK AIP ENR 5.1, "UAS
# Airspace Restrictions" dataset) into FlightDesk. Run daily from cron: it picks
# the newest dataset already in force and does nothing if that one is loaded.
# Data: NATS AIS digital datasets, used under the NATS AIS terms (value-added use).
set -eu
APP=/opt/flightdesk
STATE=/var/lib/flightdesk; mkdir -p "$STATE"
TOOLS=/opt/flightdesk-tools
BASE=https://nats-uk.ead-it.com/cms-nats
PAGE="$BASE/opencms/en/Publications/digital-datasets/"
UA="FlightDesk-airspace-refresh/1.0"
TODAY=$(date -u +%Y%m%d)
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT

# Newest UAS KML dataset whose effective date (in the file name) is not in the future.
# Prefer a corrected (CORRn) file for the same date when it downloads.
LINKS=$(curl -fsSL -A "$UA" "$PAGE" | grep -oE '/cms-nats/export/[^"]*UAS_AREA_1/EG_UAS_FR_DS_AREA1_FULL_[0-9]{8}_KML[^"]*\.zip' | sort -u)
DATE=$(echo "$LINKS" | grep -oE '_[0-9]{8}_' | tr -d _ | sort -u | awk -v t="$TODAY" '$1<=t' | tail -1)
[ -n "$DATE" ] || { echo "no NATS UAS dataset in force found"; exit 1; }
if [ "$(cat "$STATE/nats-cycle" 2>/dev/null)" = "$DATE" ]; then echo "NATS zones $DATE already loaded"; exit 0; fi

ZIP=""
# Also try the uncorrected name: NATS sometimes links only a CORRn file that fails to download.
CANDIDATES=$(echo "$LINKS" | grep "_${DATE}_" | sort -r; echo "$LINKS" | grep "_${DATE}_" | sed -E 's/_CORR[0-9]+\.zip$/.zip/' | sort -u)
for L in $CANDIDATES; do
  if curl -fsSL -A "$UA" -o "$WORK/ds.zip" "https://nats-uk.ead-it.com$L" && unzip -tq "$WORK/ds.zip" >/dev/null 2>&1; then ZIP=$L; break; fi
done
[ -n "$ZIP" ] || { echo "could not download NATS dataset $DATE"; exit 1; }
unzip -oq "$WORK/ds.zip" -d "$WORK/ds"
KMZ=$(find "$WORK/ds" -name '*.kmz' | head -1)
SUM=$(find "$WORK/ds" -name '*.sha256' | head -1)
( cd "$(dirname "$KMZ")" && sha256sum -c "$SUM" >/dev/null ) || { echo "checksum mismatch, not loading"; exit 1; }
unzip -oq "$KMZ" -d "$WORK/kml"
KML=$(find "$WORK/kml" -name '*.kml' | head -1)

# No valid-to: a cycle stays on the map until the next one has loaded, so a
# failed refresh never leaves pilots with no zones (the app flags data over 28 days old).
iso() { echo "$1" | sed -E 's/(....)(..)(..)/\1-\2-\3/'; }

SECRET=$(grep '^SUPABASE_SECRET_KEY=' "$APP/.env" | cut -d= -f2-)
mkdir -p "$TOOLS"; [ -d "$TOOLS/node_modules/@supabase/supabase-js" ] || docker run --rm -v "$TOOLS:/t" -w /t node:22-alpine sh -c 'npm init -y >/dev/null && npm i --silent @supabase/supabase-js@2 >/dev/null'
docker run --rm --network flightdesk_default \
  -v "$APP/scripts:/s/scripts:ro" -v "$TOOLS/node_modules:/s/node_modules:ro" -v "$WORK:/w" \
  -e NEXT_PUBLIC_SUPABASE_URL=http://supabase-api:8000 -e SUPABASE_SECRET_KEY="$SECRET" \
  node:22-alpine sh -c "node /s/scripts/convert-airspace.mjs nats '/w/kml/$(basename "$KML")' > /w/zones.geojson && \
    node /s/scripts/import-aviation.mjs airspace /w/zones.geojson --source 'NATS UK AIS (UAS restrictions)' \
      --licence 'NATS AIS terms: value-added use' --cycle $(iso "$DATE") --valid-from $(iso "$DATE")T00:00:00Z"
echo "$DATE" > "$STATE/nats-cycle"
echo "NATS zones $DATE loaded from $(basename "$ZIP")"
