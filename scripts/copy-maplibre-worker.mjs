// MapLibre GL 6 loads its web worker from a separate file next to the library.
// Bundlers don't emit it, so we serve the published worker from /public and
// point MapLibre at it (see src/components/location/flight-map.tsx).
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const dir = path.dirname(require.resolve("maplibre-gl/package.json"));
const { version } = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
mkdirSync("public/vendor", { recursive: true });
copyFileSync(path.join(dir, "dist", "maplibre-gl-worker.mjs"), "public/vendor/maplibre-gl-worker.mjs");
console.log(`maplibre-gl ${version} worker copied to public/vendor/`);
