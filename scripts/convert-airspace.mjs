#!/usr/bin/env node
/**
 * Converts free airspace datasets into the GeoJSON format that
 * scripts/import-aviation.mjs loads. Nothing is fetched or written to the
 * database here; the output goes through the importer's full validation.
 *
 *   # openAIP (CC BY-NC 4.0; may be used inside a paid app with attribution,
 *   # but the data itself must not be sold). Either convert a saved API
 *   # response, or fetch GB airspace with a free API key:
 *   node scripts/convert-airspace.mjs openaip openaip-gb.json > airspace.geojson
 *   OPENAIP_API_KEY=... node scripts/convert-airspace.mjs openaip --fetch GB > airspace.geojson
 *
 *   # NATS "UAS Airspace Restrictions" KML (ENR 5.1, AIRAC cycle). Check the
 *   # NATS terms for your use before importing.
 *   node scripts/convert-airspace.mjs kml uas-restrictions.kml --category FRZ > airspace.geojson
 *   # The full NATS dataset (all ENR 5.1 zones, heights read from each zone):
 *   node scripts/convert-airspace.mjs nats eaip3d-YYYY-MM-DD.kml > airspace.geojson
 *
 * Then: npm run import:aviation -- airspace airspace.geojson --source "openAIP (community data)" --licence "CC BY-NC 4.0" ...
 *
 * Heights: FlightDesk compares limits with the planned height above ground.
 * Free datasets often give limits above mean sea level (AMSL) or as flight
 * levels, and converting those to height above ground needs terrain data. To
 * stay on the safe side the converter lowers any non-ground lower limit by the
 * highest UK terrain (1,345 m), plus 600 m for flight levels (pressure
 * variation), and keeps upper limits as published (which can only overstate
 * how high the airspace reaches above ground). The result can flag airspace
 * that is actually above you; it should not miss airspace you are inside.
 */
import { readFileSync } from "node:fs";

const FT = 0.3048;
export const UK_MAX_TERRAIN_M = 1345;
export const FL_PRESSURE_MARGIN_M = 600;

/** openAIP airspace type codes → FlightDesk categories. null = not relevant to drone flights, skipped. */
export const OPENAIP_TYPES = {
  0: "OTHER", // Other
  1: "RESTRICTED",
  2: "DANGER",
  3: "PROHIBITED",
  4: "CTR",
  5: "OTHER", // TMZ
  6: "OTHER", // RMZ
  7: "OTHER", // TMA
  8: "TRA",
  9: "TRA", // TSA
  10: null, // FIR
  11: null, // UIR
  12: "OTHER", // ADIZ
  13: "ATZ",
  14: "OTHER", // MATZ (not an ATZ in law; shown as other airspace)
  15: null, // Airway
  16: "OTHER", // MTR
  17: "OTHER", // Alert area
  18: "DANGER", // Warning area
  19: "RESTRICTED", // Protected area
  20: "OTHER", // HTZ
  21: "OTHER", // Gliding sector
  22: null, // Transponder setting
  23: "OTHER", // TIZ
  24: "OTHER", // TIA
  25: "OTHER", // MTA
  26: "OTHER", // CTA
  27: null, // ACC sector
  28: "OTHER", // Aerial sporting or recreational activity
  29: "OTHER", // Low altitude overflight restriction
  30: "OTHER", // MRT
  31: "RA(T)", // TFR
  32: null, // VFR sector
  33: null, // FIS sector
  34: "OTHER", // LTA
  35: null, // UTA
  36: "OTHER", // MCTR
};

/**
 * openAIP limit → metres above ground, conservative for the given side.
 * unit: 0 m, 1 ft, 6 FL. referenceDatum: 0 GND, 1 MSL, 2 STD.
 */
export function openAipLimit(limit, side) {
  if (!limit || typeof limit.value !== "number" || !Number.isFinite(limit.value)) return null;
  const { value, unit, referenceDatum } = limit;
  let metres;
  if (unit === 6) metres = value * 100 * FT;
  else if (unit === 0) metres = value;
  else metres = value * FT; // feet is the openAIP default
  if (referenceDatum === 0) return side === "lower" && metres <= 0 ? null : Math.round(metres);
  if (side === "upper") return Math.round(metres);
  const margin = UK_MAX_TERRAIN_M + (unit === 6 || referenceDatum === 2 ? FL_PRESSURE_MARGIN_M : 0);
  const agl = metres - margin;
  return agl > 0 ? Math.round(agl) : null;
}

export function convertOpenAip(input) {
  const items = Array.isArray(input) ? input : Array.isArray(input?.items) ? input.items : null;
  if (!items) throw new Error("Expected an openAIP airspace response ({ items: [...] }) or an array of airspaces.");
  const features = [];
  let skipped = 0;
  for (const a of items) {
    const category = OPENAIP_TYPES[a?.type];
    const g = a?.geometry;
    if (!category || !g || !["Polygon", "MultiPolygon"].includes(g.type)) {
      skipped++;
      continue;
    }
    const lower = openAipLimit(a.lowerLimit, "lower");
    const upper = openAipLimit(a.upperLimit, "upper");
    features.push({
      type: "Feature",
      geometry: { type: g.type, coordinates: g.coordinates },
      properties: {
        category,
        name: String(a.name ?? "Unnamed airspace").trim(),
        ...(lower != null ? { lower_limit_m: lower } : {}),
        ...(upper != null ? { upper_limit_m: upper } : {}),
        source_ref: a._id ? `openaip:${a._id}` : undefined,
      },
    });
  }
  return { type: "FeatureCollection", features, skipped };
}

function decodeXml(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function parseRing(text) {
  const pts = text
    .trim()
    .split(/\s+/)
    .map((t) => t.split(",").map(Number))
    .filter((p) => p.length >= 2 && p.every(Number.isFinite))
    .map(([lon, lat]) => [lon, lat]);
  if (pts.length && (pts[0][0] !== pts.at(-1)[0] || pts[0][1] !== pts.at(-1)[1])) pts.push([...pts[0]]);
  return pts;
}

/**
 * Minimal KML reader for published restriction datasets: one feature per
 * Placemark, using its Polygon outer/inner boundaries (MultiGeometry becomes a
 * MultiPolygon). Heights are not read from KML styling; pass them as flags
 * when the dataset applies one band (FRZs start at the surface).
 * @param {string} xml
 * @param {{ category?: string, lowerM?: number, upperM?: number }} [opts]
 */
export function convertKml(xml, { category = "FRZ", lowerM, upperM } = {}) {
  const features = [];
  let skipped = 0;
  for (const [, body] of xml.matchAll(/<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/g)) {
    const name = decodeXml(body.match(/<name>([\s\S]*?)<\/name>/)?.[1] ?? "");
    const polygons = [];
    for (const [, poly] of body.matchAll(/<Polygon\b[^>]*>([\s\S]*?)<\/Polygon>/g)) {
      const outer = poly.match(/<outerBoundaryIs>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/)?.[1];
      if (!outer) continue;
      const inner = [...poly.matchAll(/<innerBoundaryIs>[\s\S]*?<coordinates>([\s\S]*?)<\/coordinates>/g)].map((m) => parseRing(m[1]));
      polygons.push([parseRing(outer), ...inner]);
    }
    if (!polygons.length || !name) {
      skipped++;
      continue;
    }
    features.push({
      type: "Feature",
      geometry: polygons.length === 1 ? { type: "Polygon", coordinates: polygons[0] } : { type: "MultiPolygon", coordinates: polygons },
      properties: {
        category,
        name,
        ...(lowerM != null ? { lower_limit_m: lowerM } : {}),
        ...(upperM != null ? { upper_limit_m: upperM } : {}),
      },
    });
  }
  return { type: "FeatureCollection", features, skipped };
}

/**
 * NATS "UAS Airspace Restrictions" dataset (UK AIP ENR 5.1, KML inside a KMZ).
 * Each Placemark is named "<designator> <NAME>"; the description holds the
 * published limits ("Upper limit: 400 FT AGL", "Lower limit: SFC").
 *   EGP...            prohibited area
 *   EGD...            danger area
 *   EGR<n>U<nnn><X>   aerodrome Flight Restriction Zone part (runway end, boundary)
 *   EGR<n>U<nnn>      other UAS restriction zone (prisons, ports, ...), or an FRZ when named so
 *   EGR...            restricted area
 */
export function natsCategory(name) {
  const code = String(name).trim().split(/\s+/)[0].toUpperCase();
  if (code.startsWith("EGP")) return "PROHIBITED";
  if (code.startsWith("EGD")) return "DANGER";
  if (/^EGR\d*U\d+[A-Z]$/.test(code) || /\bFRZ\b/i.test(name)) return "FRZ";
  return "RESTRICTED";
}

/** Published NATS limit text → metres above ground, conservative for the side (as openAipLimit). */
export function natsLimit(text, side) {
  const t = String(text ?? "").trim().toUpperCase();
  if (!t || t === "SFC" || t === "GND") return null;
  if (t === "UNL") return null;
  let m = t.match(/^FL\s*(\d+)/);
  if (m) {
    const metres = Number(m[1]) * 100 * FT;
    if (side === "upper") return Math.round(metres);
    const agl = metres - UK_MAX_TERRAIN_M - FL_PRESSURE_MARGIN_M;
    return agl > 0 ? Math.round(agl) : null;
  }
  m = t.match(/^([\d,.]+)\s*FT\s*(AGL|ALT|AMSL|MSL)?/);
  if (!m) return null;
  const metres = Number(m[1].replace(/,/g, "")) * FT;
  if (m[2] === "AGL") return side === "lower" && metres <= 0 ? null : Math.round(metres);
  if (side === "upper") return Math.round(metres);
  const agl = metres - UK_MAX_TERRAIN_M;
  return agl > 0 ? Math.round(agl) : null;
}

export function convertNatsKml(xml) {
  const base = convertKml(xml, { category: "OTHER" });
  const descriptions = new Map();
  for (const [, body] of xml.matchAll(/<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/g)) {
    const name = decodeXml(body.match(/<name>([\s\S]*?)<\/name>/)?.[1] ?? "");
    descriptions.set(name, decodeXml(body.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? ""));
  }
  for (const f of base.features) {
    const name = f.properties.name;
    const desc = descriptions.get(name) ?? "";
    const upper = natsLimit(desc.match(/Upper limit:\s*([^<\n]+)/i)?.[1], "upper");
    const lower = natsLimit(desc.match(/Lower limit:\s*([^<\n]+)/i)?.[1], "lower");
    f.properties = {
      category: natsCategory(name),
      name,
      ...(lower != null ? { lower_limit_m: lower } : {}),
      ...(upper != null ? { upper_limit_m: upper } : {}),
      source_ref: `nats:${name.split(/\s+/)[0]}`,
    };
  }
  return base;
}

async function fetchOpenAip(country) {
  const key = process.env.OPENAIP_API_KEY;
  if (!key) throw new Error("Set OPENAIP_API_KEY (free from openaip.net) to fetch, or pass a saved response file.");
  const base = process.env.OPENAIP_API_URL ?? "https://api.core.openaip.net/api";
  const items = [];
  for (let page = 1; page < 200; page++) {
    const res = await fetch(`${base}/airspaces?country=${encodeURIComponent(country)}&limit=1000&page=${page}`, { headers: { "x-openaip-api-key": key, accept: "application/json" } });
    if (!res.ok) throw new Error(`openAIP returned ${res.status}`);
    const body = await res.json();
    items.push(...(body.items ?? []));
    if (!body.nextPage || !(body.items ?? []).length) break;
  }
  return { items };
}

function flag(argv, name) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}

async function main() {
  const argv = process.argv.slice(2);
  const [kind, file] = argv;
  let out;
  if (kind === "openaip") {
    const country = flag(argv, "fetch");
    const input = country ? await fetchOpenAip(country) : JSON.parse(readFileSync(file, "utf8"));
    out = convertOpenAip(input);
  } else if (kind === "nats" && file) {
    out = convertNatsKml(readFileSync(file, "utf8"));
  } else if (kind === "kml" && file) {
    const num = (v) => (v == null ? undefined : Number(v));
    out = convertKml(readFileSync(file, "utf8"), { category: flag(argv, "category") ?? "FRZ", lowerM: num(flag(argv, "lower-m")), upperM: num(flag(argv, "upper-m")) });
  } else {
    console.error("Usage: convert-airspace.mjs openaip <file> | openaip --fetch GB | nats <file.kml> | kml <file> [--category FRZ] [--lower-m 0] [--upper-m 120]");
    process.exit(2);
  }
  const { skipped, ...fc } = out;
  process.stdout.write(JSON.stringify(fc));
  console.error(`Converted ${fc.features.length} areas (${skipped} skipped as not relevant or without polygons).`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
