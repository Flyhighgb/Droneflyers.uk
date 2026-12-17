#!/usr/bin/env node
/**
 * Loads licensed UK aviation data into FlightDesk.
 *
 *   node --env-file=.env.local scripts/import-aviation.mjs airspace data.geojson \
 *        --source "NATS UK AIS" --licence "Licence ref ABC" --cycle 2601 \
 *        --valid-from 2026-01-22 --valid-to 2026-02-19
 *
 *   node --env-file=.env.local scripts/import-aviation.mjs notams notams.json \
 *        --source "Provider name" --licence "Licence ref"
 *
 * Only load data you are licensed to use. Every record is validated first;
 * if any record is invalid nothing is written. On success the matching
 * integration_status row is marked configured and fresh, which switches the
 * flight checker from "not checked" to live checks for that data type.
 *
 * Airspace file: GeoJSON FeatureCollection. Each feature has a Polygon or
 * MultiPolygon geometry, or a Point with properties.radius_m (circular zones),
 * and properties: category (FRZ, CTR, ATZ, DANGER, RESTRICTED, PROHIBITED,
 * RA(T), TRA, OTHER), name, lower_limit_m / upper_limit_m (or lower_limit_ft /
 * upper_limit_ft; omit lower for surface, upper for unlimited), optional
 * source_ref, valid_from, valid_to.
 *
 * NOTAM file: JSON array of { notam_id, raw_text, latitude, longitude,
 * radius_nm, lower_limit_ft, upper_limit_ft, valid_from, valid_to, q_code }.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const CATEGORIES = new Set(["FRZ", "CTR", "ATZ", "DANGER", "RESTRICTED", "PROHIBITED", "RA(T)", "TRA", "OTHER"]);
const FT = 0.3048;

function args(argv) {
  const [kind, file, ...rest] = argv;
  const opts = {};
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith("--")) {
      const k = rest[i].slice(2);
      const v = rest[i + 1] && !rest[i + 1].startsWith("--") ? rest[++i] : true;
      opts[k] = v;
    }
  }
  return { kind, file, opts };
}

const isNum = (v) => typeof v === "number" && Number.isFinite(v);
const validPos = (p) => Array.isArray(p) && p.length >= 2 && isNum(p[0]) && isNum(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;
const validRing = (r) => Array.isArray(r) && r.length >= 4 && r.every(validPos) && r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1];
const validDate = (v) => v == null || (typeof v === "string" && Number.isFinite(Date.parse(v)));

export function bbox(g) {
  if (g.type === "Point") {
    const dLat = g.radius_m / 111320;
    const dLon = g.radius_m / (111320 * Math.cos((g.coordinates[1] * Math.PI) / 180));
    return [g.coordinates[1] - dLat, g.coordinates[0] - dLon, g.coordinates[1] + dLat, g.coordinates[0] + dLon];
  }
  const pts = g.type === "Polygon" ? g.coordinates.flat() : g.coordinates.flat(2);
  const lats = pts.map((p) => p[1]);
  const lons = pts.map((p) => p[0]);
  return [Math.min(...lats), Math.min(...lons), Math.max(...lats), Math.max(...lons)];
}

export function validateAirspace(fc) {
  const errors = [];
  const rows = [];
  if (fc?.type !== "FeatureCollection" || !Array.isArray(fc.features)) return { errors: ["File is not a GeoJSON FeatureCollection."], rows };
  fc.features.forEach((f, i) => {
    const at = `feature ${i}${f?.properties?.name ? ` (${f.properties.name})` : ""}`;
    const p = f?.properties ?? {};
    const g = f?.geometry;
    if (!CATEGORIES.has(p.category)) errors.push(`${at}: category must be one of ${[...CATEGORIES].join(", ")}`);
    if (typeof p.name !== "string" || !p.name.trim()) errors.push(`${at}: name is required`);
    let geometry = null;
    if (g?.type === "Polygon" && Array.isArray(g.coordinates) && g.coordinates.every(validRing)) geometry = { type: "Polygon", coordinates: g.coordinates };
    else if (g?.type === "MultiPolygon" && Array.isArray(g.coordinates) && g.coordinates.every((poly) => Array.isArray(poly) && poly.every(validRing)))
      geometry = { type: "MultiPolygon", coordinates: g.coordinates };
    else if (g?.type === "Point" && validPos(g.coordinates) && isNum(p.radius_m) && p.radius_m > 0 && p.radius_m < 200000)
      geometry = { type: "Point", coordinates: g.coordinates.slice(0, 2), radius_m: p.radius_m };
    else errors.push(`${at}: geometry must be a closed Polygon/MultiPolygon, or a Point with properties.radius_m`);
    const lower = isNum(p.lower_limit_m) ? p.lower_limit_m : isNum(p.lower_limit_ft) ? p.lower_limit_ft * FT : null;
    const upper = isNum(p.upper_limit_m) ? p.upper_limit_m : isNum(p.upper_limit_ft) ? p.upper_limit_ft * FT : null;
    if (lower != null && upper != null && lower > upper) errors.push(`${at}: lower limit is above upper limit`);
    if (!validDate(p.valid_from) || !validDate(p.valid_to)) errors.push(`${at}: valid_from / valid_to must be dates`);
    if (geometry) {
      const [minLat, minLon, maxLat, maxLon] = bbox(geometry);
      rows.push({
        source_ref: p.source_ref ?? null,
        category: p.category,
        name: String(p.name).trim().slice(0, 200),
        lower_limit_m: lower,
        upper_limit_m: upper,
        geometry,
        valid_from: p.valid_from ?? null,
        valid_to: p.valid_to ?? null,
        min_lat: minLat,
        min_lon: minLon,
        max_lat: maxLat,
        max_lon: maxLon,
      });
    }
  });
  return { errors, rows };
}

export function validateNotams(list) {
  const errors = [];
  const rows = [];
  if (!Array.isArray(list)) return { errors: ["File is not a JSON array."], rows };
  list.forEach((n, i) => {
    const at = `notam ${i}${n?.notam_id ? ` (${n.notam_id})` : ""}`;
    if (typeof n?.notam_id !== "string" || !n.notam_id.trim()) errors.push(`${at}: notam_id is required`);
    if (typeof n?.raw_text !== "string" || !n.raw_text.trim()) errors.push(`${at}: raw_text is required`);
    if (!(isNum(n?.latitude) && isNum(n?.longitude) && Math.abs(n.latitude) <= 90 && Math.abs(n.longitude) <= 180)) errors.push(`${at}: latitude/longitude required`);
    if (!(isNum(n?.radius_nm) && n.radius_nm > 0 && n.radius_nm <= 999)) errors.push(`${at}: radius_nm must be between 0 and 999`);
    if (!validDate(n?.valid_from) || !validDate(n?.valid_to)) errors.push(`${at}: valid_from / valid_to must be dates`);
    rows.push({
      notam_id: String(n?.notam_id ?? "").trim(),
      q_code: n?.q_code ?? null,
      latitude: n?.latitude,
      longitude: n?.longitude,
      radius_nm: n?.radius_nm,
      lower_limit_ft: isNum(n?.lower_limit_ft) ? Math.round(n.lower_limit_ft) : null,
      upper_limit_ft: isNum(n?.upper_limit_ft) ? Math.round(n.upper_limit_ft) : null,
      valid_from: n?.valid_from ?? null,
      valid_to: n?.valid_to ?? null,
      raw_text: String(n?.raw_text ?? "").slice(0, 4000),
    });
  });
  return { errors, rows };
}

async function main() {
  const { kind, file, opts } = args(process.argv.slice(2));
  if (!["airspace", "notams"].includes(kind) || !file || !opts.source || !opts.licence) {
    console.error("Usage: import-aviation.mjs <airspace|notams> <file> --source <name> --licence <licence reference> [--cycle <AIRAC>] [--valid-from <date>] [--valid-to <date>]");
    process.exit(2);
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (use --env-file=.env.local).");
    process.exit(2);
  }
  const db = createClient(url, key, { auth: { persistSession: false } });
  const statusKey = kind === "airspace" ? "uk-airspace" : "uk-notam";
  const data = JSON.parse(readFileSync(file, "utf8"));
  const { errors, rows } = kind === "airspace" ? validateAirspace(data) : validateNotams(data);
  if (errors.length) {
    console.error(`Validation failed. Nothing was imported.\n- ${errors.slice(0, 50).join("\n- ")}${errors.length > 50 ? `\n…and ${errors.length - 50} more` : ""}`);
    await db.from("integration_status").update({ last_error_at: new Date().toISOString(), last_error: `Import validation failed (${errors.length} errors)` }).eq("key", statusKey);
    process.exit(1);
  }
  const retrieved_at = new Date().toISOString();
  const base = { source: String(opts.source), country_code: "GB", retrieved_at };
  let error;
  if (kind === "airspace") {
    const cycle = opts.cycle ? String(opts.cycle) : retrieved_at.slice(0, 10);
    const full = rows.map((r) => ({
      ...base,
      ...r,
      licence: String(opts.licence),
      effective_cycle: cycle,
      source_ref: r.source_ref ?? `${r.category}:${r.name}`,
      valid_from: r.valid_from ?? (opts["valid-from"] || null),
      valid_to: r.valid_to ?? (opts["valid-to"] || null),
    }));
    ({ error } = await db.from("airspace_data").upsert(full, { onConflict: "source,source_ref,effective_cycle" }));
    // Older cycles from the same source are removed only after the new one is in.
    if (!error) ({ error } = await db.from("airspace_data").delete().eq("source", base.source).neq("effective_cycle", cycle));
  } else {
    ({ error } = await db.from("notams").upsert(rows.map((r) => ({ ...base, ...r })), { onConflict: "source,notam_id" }));
    if (!error) ({ error } = await db.from("notams").delete().eq("source", base.source).lt("valid_to", retrieved_at));
  }
  if (error) {
    console.error("Import failed:", error.message);
    await db.from("integration_status").update({ last_error_at: new Date().toISOString(), last_error: error.message.slice(0, 500) }).eq("key", statusKey);
    process.exit(1);
  }
  await db.from("integration_status").update({ configured: true, last_success_at: retrieved_at, last_error: null, updated_at: retrieved_at }).eq("key", statusKey);
  console.log(`Imported ${rows.length} ${kind === "airspace" ? "airspace records" : "NOTAMs"} from ${opts.source}.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => {
  console.error(e);
  process.exit(1);
});
