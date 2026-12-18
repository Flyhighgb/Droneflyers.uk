"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MlMap, Marker, MapGeoJSONFeature } from "maplibre-gl";
import { Layers, MapPinOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { AirspaceLegend, type AirspaceState } from "./airspace-legend";
import { ZONE_COLOURS, ZONE_LEVEL_COPY, type ZoneLevel, type ZoneProperties } from "@/lib/aviation/zones";

/**
 * Basemap from OpenFreeMap (OpenStreetMap data) unless NEXT_PUBLIC_MAP_STYLE_URL
 * is set. With `airspace`, drone zones from /api/airspace are drawn on top:
 * red for restricted, amber for controlled airspace. Areas without a zone are
 * not shown as "clear": the legend says the map is not a permission to fly.
 */
export const MAP_STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/positron";
const UK_CENTRE: [number, number] = [-2.5, 54.3];
/** Below this zoom the visible area is too large to load zones for. */
export const AIRSPACE_MIN_ZOOM = 7;

type MapLib = typeof import("maplibre-gl");

export function FlightMap({
  lat,
  lon,
  onPick,
  className,
  radiusM,
  airspace = false,
  initialView,
  cooperativeGestures = true,
}: {
  lat: number | null;
  lon: number | null;
  onPick?: (lat: number, lon: number) => void;
  className?: string;
  radiusM?: number;
  /** Draw drone zones (airspace) over the map. */
  airspace?: boolean;
  /** Where to start when no point is selected. */
  initialView?: { lat: number; lon: number; zoom: number };
  /** Require two fingers / Ctrl+scroll to move the map, so the page still scrolls. */
  cooperativeGestures?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const lib = useRef<MapLib | null>(null);
  const marker = useRef<Marker | null>(null);
  const pickRef = useRef(onPick);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [zones, setZones] = useState<AirspaceState>({ kind: "loading" });
  const [legendOpen, setLegendOpen] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const initial = useRef(initialView);
  const cooperative = useRef(cooperativeGestures);

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    let cancelled = false;
    let instance: MlMap | null = null;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (cancelled || !el.current) return;
        lib.current = maplibregl;
        maplibregl.setWorkerUrl(`${window.location.origin}/vendor/maplibre-gl-worker.mjs`);
        const start = initial.current;
        const m = new maplibregl.Map({
          container: el.current,
          style: MAP_STYLE_URL,
          center: start ? [start.lon, start.lat] : UK_CENTRE,
          zoom: start?.zoom ?? 4.6,
          attributionControl: { compact: true },
          cooperativeGestures: cooperative.current,
        });
        instance = m;
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        m.on("error", () => {
          if (!m.isStyleLoaded()) setFailed(true);
        });
        m.on("load", () => {
          m.resize();
          // Small maps start with the key folded so it doesn't hide the map.
          if (el.current && el.current.clientHeight < 400) setLegendOpen(false);
          setReady(true);
        });
        // Keep the canvas sized to its container as layouts settle.
        const ro = new ResizeObserver(() => m.resize());
        ro.observe(el.current);
        m.once("remove", () => ro.disconnect());
        m.on("click", (e) => pickRef.current?.(Math.round(e.lngLat.lat * 1e5) / 1e5, Math.round(e.lngLat.lng * 1e5) / 1e5));
        marker.current = new maplibregl.Marker({ color: "#3d7cff" });
        map.current = m;
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      instance?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !marker.current) return;
    if (lat == null || lon == null) {
      marker.current.remove();
      return;
    }
    marker.current.setLngLat([lon, lat]).addTo(m);
    if (ready) m.easeTo({ center: [lon, lat], zoom: Math.max(m.getZoom(), 12), duration: 600 });
    else m.jumpTo({ center: [lon, lat], zoom: 12 });
  }, [lat, lon, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const id = "check-radius";
    const data = lat != null && lon != null && radiusM ? circle(lat, lon, radiusM) : null;
    const src = m.getSource(id) as { setData?: (d: unknown) => void } | undefined;
    if (!data) {
      if (m.getLayer(id)) m.removeLayer(id);
      if (m.getLayer(`${id}-line`)) m.removeLayer(`${id}-line`);
      if (src) m.removeSource(id);
      return;
    }
    if (src?.setData) src.setData(data);
    else {
      m.addSource(id, { type: "geojson", data });
      m.addLayer({ id, type: "fill", source: id, paint: { "fill-color": "#3d7cff", "fill-opacity": 0.08 } });
      m.addLayer({ id: `${id}-line`, type: "line", source: id, paint: { "line-color": "#3d7cff", "line-width": 1.5, "line-dasharray": [2, 2] } });
    }
  }, [lat, lon, radiusM, ready]);

  // Drone zones overlay.
  useEffect(() => {
    const m = map.current;
    const maplibregl = lib.current;
    if (!m || !ready || !airspace || !maplibregl) return;
    const SRC = "airspace";
    const byLevel = <T,>(restriction: T, caution: T, info: T) => ["match", ["get", "level"], "restriction", restriction, "caution", caution, info] as unknown as T;
    m.addSource(SRC, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    // Zones go under the check radius so the chosen point stays visible.
    const before = m.getLayer("check-radius") ? "check-radius" : undefined;
    m.addLayer({ id: "airspace-fill", type: "fill", source: SRC, paint: { "fill-color": byLevel(ZONE_COLOURS.restriction, ZONE_COLOURS.caution, ZONE_COLOURS.info), "fill-opacity": byLevel(0.22, 0.14, 0.08) } }, before);
    m.addLayer({ id: "airspace-line", type: "line", source: SRC, paint: { "line-color": byLevel(ZONE_COLOURS.restriction, ZONE_COLOURS.caution, ZONE_COLOURS.info), "line-width": byLevel(2, 1.5, 1), "line-opacity": 0.9 } }, before);

    const setData = (d: unknown) => (m.getSource(SRC) as { setData: (d: unknown) => void } | undefined)?.setData(d);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ctrl: AbortController | undefined;
    const load = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        if (m.getZoom() < AIRSPACE_MIN_ZOOM) {
          setZones({ kind: "zoom" });
          return;
        }
        const b = m.getBounds();
        const bbox = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].map((x) => x.toFixed(4)).join(",");
        ctrl?.abort();
        ctrl = new AbortController();
        setZones((z) => (z.kind === "ok" ? { ...z, loading: true } : { kind: "loading" }));
        try {
          const res = await fetch(`/api/airspace?bbox=${bbox}`, { signal: ctrl.signal });
          const body = await res.json();
          if (body.status === "ok") {
            setData(body.zones);
            setZones({ kind: "ok", mode: body.mode, count: body.zones.features.length, source: body.source });
          } else if (body.status === "zoom") setZones({ kind: "zoom" });
          else {
            setData({ type: "FeatureCollection", features: [] });
            setZones({ kind: "unavailable", reason: body.reason ?? "Drone zones couldn't be loaded." });
          }
        } catch (err) {
          if ((err as Error).name !== "AbortError") setZones({ kind: "unavailable", reason: "Drone zones couldn't be loaded. Check your connection." });
        }
      }, 250);
    };

    const popup = new maplibregl.Popup({ closeButton: true, maxWidth: "300px" });
    const onClick = (e: { point: { x: number; y: number }; lngLat: { lng: number; lat: number } }) => {
      const hits = m.queryRenderedFeatures([e.point.x, e.point.y], { layers: ["airspace-fill"] });
      if (!hits.length) {
        popup.remove();
        return;
      }
      popup.setLngLat(e.lngLat).setDOMContent(zonePopup(hits)).addTo(m);
      // Fold the key away so it doesn't cover the zone details.
      setLegendOpen(false);
    };
    const enter = () => (m.getCanvas().style.cursor = "pointer");
    const leave = () => (m.getCanvas().style.cursor = "");

    m.on("moveend", load);
    m.on("click", onClick);
    m.on("mouseenter", "airspace-fill", enter);
    m.on("mouseleave", "airspace-fill", leave);
    load();
    return () => {
      clearTimeout(timer);
      ctrl?.abort();
      popup.remove();
      m.off("moveend", load);
      m.off("click", onClick);
      m.off("mouseenter", "airspace-fill", enter);
      m.off("mouseleave", "airspace-fill", leave);
      if (!map.current) return;
      if (m.getLayer("airspace-line")) m.removeLayer("airspace-line");
      if (m.getLayer("airspace-fill")) m.removeLayer("airspace-fill");
      if (m.getSource(SRC)) m.removeSource(SRC);
    };
  }, [airspace, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !m.getLayer("airspace-fill")) return;
    for (const l of ["airspace-fill", "airspace-line"]) m.setLayoutProperty(l, "visibility", showZones ? "visible" : "none");
  }, [showZones, ready, zones]);

  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-line bg-surface-2", className)}>
      <div ref={el} className="h-full w-full" aria-label={onPick ? "Map. Click to choose a point." : "Map of the selected location"} role="region" />
      {airspace && ready && !failed && (
        <>
          <button
            type="button"
            onClick={() => setShowZones((v) => !v)}
            aria-pressed={showZones}
            className="absolute left-2 top-2 z-10 inline-flex items-center gap-1.5 rounded-md border border-black/10 bg-white/95 px-2 py-1 text-[11.5px] font-medium text-slate-800 shadow-sm hover:bg-white"
          >
            <Layers className="size-3.5" aria-hidden /> Drone zones {showZones ? "on" : "off"}
          </button>
          <AirspaceLegend state={showZones ? zones : { kind: "unavailable", reason: "switched off. Turn them on to see where you can't fly." }} open={legendOpen} onOpenChange={setLegendOpen} />
        </>
      )}
      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-2 p-4 text-center text-[13px] text-muted">
          <MapPinOff className="size-5 text-subtle" />
          The map couldn&apos;t load. You can still search for a place or enter coordinates.
        </div>
      )}
    </div>
  );
}

/** Popup listing every zone under the clicked point. Built from DOM nodes so zone names are never parsed as HTML. */
function zonePopup(hits: MapGeoJSONFeature[]) {
  const seen = new Set<string>();
  const zones = hits
    .map((h) => h.properties as unknown as ZoneProperties)
    .filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)))
    .sort((a, b) => Number(b.rank) - Number(a.rank));
  const root = document.createElement("div");
  root.style.cssText = "font: 12.5px/1.45 system-ui, sans-serif; color: #0b1220; max-height: 260px; overflow: auto; padding-right: 8px";
  const add = (parent: HTMLElement, tag: string, text: string, css = "") => {
    const n = document.createElement(tag);
    n.textContent = text;
    if (css) n.style.cssText = css;
    parent.appendChild(n);
    return n;
  };
  for (const z of zones) {
    const level = (z.level in ZONE_COLOURS ? z.level : "info") as ZoneLevel;
    const box = add(root, "div", "", "padding: 4px 0 6px; border-bottom: 1px solid #e5e7eb");
    add(box, "div", `${ZONE_LEVEL_COPY[level].label} · ${z.categoryLabel}`, `font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .03em; color: ${ZONE_COLOURS[level]}`);
    add(box, "div", z.name, "font-weight: 600");
    add(box, "div", `Height: ${z.limits}`);
    add(box, "div", `Source: ${z.source}${z.cycle ? `, cycle ${z.cycle}` : ""}`, "color: #536077");
    if (String(z.sample) === "true") add(box, "div", "Sample zone for the demo. Not real airspace.", "color: #9333ea");
  }
  add(root, "div", "Run a flight check for the full briefing, including permissions and NOTAMs.", "padding-top: 6px; color: #536077");
  return root;
}

function circle(lat: number, lon: number, radiusM: number) {
  const pts: [number, number][] = [];
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    pts.push([lon + dLon * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [pts] } };
}
