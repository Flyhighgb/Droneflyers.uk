"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MlMap, Marker, MapLayerMouseEvent } from "maplibre-gl";
import { Layers, MapPinOff } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ZoneProperties } from "@/lib/aviation/zones";

/**
 * Map of the flight area. Tiles from OpenFreeMap (OpenStreetMap data) unless
 * NEXT_PUBLIC_MAP_STYLE_URL is set. Airspace zones from the imported data are
 * drawn on top (red: restrictive, amber: other airspace) with their source;
 * the map always says that an empty area is not a permission to fly.
 */
export const MAP_STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/positron";
const UK_CENTRE: [number, number] = [-2.5, 54.3];

export function FlightMap({
  lat,
  lon,
  onPick,
  className,
  radiusM,
  airspace = true,
}: {
  lat: number | null;
  lon: number | null;
  onPick?: (lat: number, lon: number) => void;
  className?: string;
  radiusM?: number;
  /** Draw airspace zones from the imported data. */
  airspace?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const pickRef = useRef(onPick);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [zones, setZones] = useState<ZoneStatus>({ kind: "loading", text: "Loading airspace…" });
  const [showZones, setShowZones] = useState(true);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);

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
        const m = new maplibregl.Map({
          container: el.current,
          style: MAP_STYLE_URL,
          center: UK_CENTRE,
          zoom: 4.6,
          attributionControl: { compact: true },
          cooperativeGestures: true,
        });
        instance = m;
        m.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        m.on("error", () => {
          if (!m.isStyleLoaded()) setFailed(true);
        });
        m.on("load", () => {
          m.resize();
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

  // Airspace zones: fetched for the visible area after each move.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !airspace) return;
    const id = "zones";
    if (!m.getSource(id)) {
      m.addSource(id, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      const color = ["match", ["get", "severity"], "restriction", "#e5484d", "#f5a524"] as unknown as string;
      m.addLayer({ id: `${id}-fill`, type: "fill", source: id, paint: { "fill-color": color, "fill-opacity": 0.16 } });
      m.addLayer({ id: `${id}-line`, type: "line", source: id, paint: { "line-color": color, "line-width": 1.6, "line-dasharray": ["case", ["get", "sample"], ["literal", [3, 2]], ["literal", [1, 0]]] as unknown as number[] } });
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    let ctrl: AbortController | null = null;
    const load = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(async () => {
        ctrl?.abort();
        ctrl = new AbortController();
        const b = m.getBounds();
        const clamp = (v: number, lim: number) => Math.max(-lim, Math.min(lim, v));
        const bbox = [clamp(b.getWest(), 180), clamp(b.getSouth(), 90), clamp(b.getEast(), 180), clamp(b.getNorth(), 90)].map((v) => v.toFixed(4)).join(",");
        try {
          const res = await fetch(`/api/airspace?bbox=${bbox}`, { signal: ctrl.signal });
          const body = await res.json();
          const src = m.getSource(id) as { setData?: (d: unknown) => void } | undefined;
          if (body.status === "ok") {
            src?.setData?.(body.zones);
            const count = body.zones.features.length;
            setZones({ kind: "ok", sample: body.sample, text: `${count ? `${count} zone${count === 1 ? "" : "s"} in view` : "No zones in the loaded data for this area"}${body.source ? ` · ${body.source}` : ""}${body.truncated ? " · zoom in to see all" : ""}` });
          } else {
            src?.setData?.({ type: "FeatureCollection", features: [] });
            setZones({ kind: body.status === "zoom" ? "zoom" : "unavailable", text: body.reason ?? "Airspace zones aren't available." });
          }
        } catch (e) {
          if ((e as Error).name !== "AbortError") setZones({ kind: "unavailable", text: "Airspace zones couldn't be loaded." });
        }
      }, 250);
    };
    const onClick = (e: MapLayerMouseEvent) => {
      const maplibregl = lib.current;
      const f = e.features?.[0];
      if (!maplibregl || !f) return;
      const p = f.properties as unknown as ZoneProperties;
      new maplibregl.Popup({ maxWidth: "260px", className: "zone-popup" }).setLngLat(e.lngLat).setDOMContent(zonePopup(p)).addTo(m);
    };
    const enter = () => (m.getCanvas().style.cursor = "pointer");
    const leave = () => (m.getCanvas().style.cursor = "");
    load();
    m.on("moveend", load);
    m.on("click", `${id}-fill`, onClick);
    m.on("mouseenter", `${id}-fill`, enter);
    m.on("mouseleave", `${id}-fill`, leave);
    return () => {
      if (timer) clearTimeout(timer);
      ctrl?.abort();
      m.off("moveend", load);
      m.off("click", `${id}-fill`, onClick);
      m.off("mouseenter", `${id}-fill`, enter);
      m.off("mouseleave", `${id}-fill`, leave);
    };
  }, [ready, airspace]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready || !m.getLayer("zones-fill")) return;
    for (const l of ["zones-fill", "zones-line"]) m.setLayoutProperty(l, "visibility", showZones ? "visible" : "none");
  }, [showZones, ready]);

  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-line bg-surface-2", className)}>
      <div ref={el} className="h-full w-full" aria-label={onPick ? "Map. Click to choose a point." : "Map of the selected location"} role="region" />
      {airspace && ready && !failed && (
        <>
          <button
            type="button"
            onClick={() => setShowZones((v) => !v)}
            aria-pressed={showZones}
            className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-md border border-black/10 bg-white/95 px-2 py-1 text-[11.5px] font-medium text-slate-800 shadow-sm hover:bg-white"
          >
            <Layers className="size-3.5" /> Airspace {showZones ? "on" : "off"}
          </button>
          {showZones && (
            <div className="pointer-events-none absolute bottom-2 left-2 max-w-[min(340px,calc(100%-5.5rem))] rounded-md border border-black/10 bg-white/95 px-2 py-1.5 text-[11px] leading-snug text-slate-700 shadow-sm" role="status" aria-live="polite">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm border border-[#e5484d] bg-[#e5484d]/25" aria-hidden /> No-fly / restricted</span>
                <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm border border-[#f5a524] bg-[#f5a524]/25" aria-hidden /> Controlled / other</span>
              </div>
              <p className={cn("mt-0.5", zones.kind === "unavailable" && "font-medium text-amber-700", zones.kind === "ok" && zones.sample && "font-medium text-violet-700")}>
                {zones.kind === "ok" && zones.sample ? "SAMPLE zones, not real airspace · " : ""}
                {zones.text}
              </p>
              <p className="mt-0.5 text-slate-500">No zone shown doesn&apos;t mean you may fly. NOTAMs and temporary restrictions aren&apos;t drawn.</p>
            </div>
          )}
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

type ZoneStatus = { kind: "loading" | "ok" | "zoom" | "unavailable"; text: string; sample?: boolean };

/** Popup content built with DOM nodes (no HTML strings), so zone names can't inject markup. */
function zonePopup(p: ZoneProperties) {
  const root = document.createElement("div");
  root.style.cssText = "font: 12px/1.4 system-ui, sans-serif; color: #1f2937";
  const add = (text: string, css: string) => {
    const d = document.createElement("div");
    d.textContent = text;
    d.style.cssText = css;
    root.appendChild(d);
  };
  add(`${p.sample ? "SAMPLE · " : ""}${p.categoryLabel}`, `font-weight:600;color:${p.severity === "restriction" ? "#c62a2f" : "#b26b00"}`);
  add(p.name, "font-weight:600;margin-top:2px");
  add(p.limits, "margin-top:4px");
  add(`Source: ${p.source}${p.cycle ? `, cycle ${p.cycle}` : ""}`, "margin-top:4px;color:#6b7280");
  add(
    p.severity === "restriction" ? "Flying here needs permission from the relevant authority, or may not be allowed at all." : "Check the rules for this airspace before flying; you may need permission.",
    "margin-top:4px;color:#374151",
  );
  return root;
}
