import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/env";

export const alt = "DroneFlyers FlightDesk: UK drone flight planning, weather and logbook";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social sharing card, generated at build time (no external fonts or images). */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "linear-gradient(135deg, #060a13 0%, #0c1830 60%, #0f2a4a 100%)", color: "#f5f7fb", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: "linear-gradient(135deg, #4f8cff, #22c3e6)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 34, fontWeight: 700 }}>▲</div>
          <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.5 }}>{siteConfig.name}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>{siteConfig.tagline}</div>
          <div style={{ fontSize: 28, color: "#a9b4c8" }}>Flight checks, drone weather, mission planning, logbook and business tools for UK pilots.</div>
        </div>
        <div style={{ fontSize: 24, color: "#7fb0ff" }}>{siteConfig.domain}</div>
      </div>
    ),
    size,
  );
}
