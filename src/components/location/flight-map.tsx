"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState } from "react";
import type { Map as MlMap, Marker } from "maplibre-gl";
import { MapPinOff } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Basemap only — the map shows where you are checking, not airspace. Tiles
 * from OpenFreeMap (OpenStreetMap data) unless NEXT_PUBLIC_MAP_STYLE_URL is set.
 */
export const MAP_STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/positron";
const UK_CENTRE: [number, number] = [-2.5, 54.3];

export function FlightMap({
  lat,
  lon,
  onPick,
  className,
  radiusM,
}: {
  lat: number | null;
  lon: number | null;
  onPick?: (lat: number, lon: number) => void;
  className?: string;
  radiusM?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const marker = useRef<Marker | null>(null);
  const pickRef = useRef(onPick);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    let cancelled = false;
    let instance: MlMap | null = null;
    import("maplibre-gl")
      .then((maplibregl) => {
        if (cancelled || !el.current) return;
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

  return (
    <div className={cn("relative overflow-hidden rounded-xl border border-line bg-surface-2", className)}>
      <div ref={el} className="h-full w-full" aria-label={onPick ? "Map. Click to choose a point." : "Map of the selected location"} role="region" />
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
