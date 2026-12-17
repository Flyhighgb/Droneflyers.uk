import "server-only";

/**
 * UK aviation data providers (airspace, Flight Restriction Zones, NOTAMs and
 * temporary restrictions). No licensed live source is connected yet, so the
 * live provider reports "unavailable" — it never reports "clear". The demo
 * provider returns obviously fictional findings for the demo workspace.
 */
export type AviationFinding = { status: "clear" | "caution" | "restriction" | "info"; title: string; detail: string };
export type AviationLookup =
  | { status: "ok"; findings: AviationFinding[]; source: { name: string; url: string; licence: string; retrievedAt: string; validTo?: string | null } }
  | { status: "unavailable"; reason: string };

export interface AviationProvider {
  id: string;
  mode: "live" | "demo";
  airspace(lat: number, lon: number, heightM: number, at: Date): Promise<AviationLookup>;
  temporary(lat: number, lon: number, heightM: number, at: Date): Promise<AviationLookup>;
}

const notConnected: AviationProvider = {
  id: "none",
  mode: "live",
  async airspace() {
    return { status: "unavailable", reason: "No licensed UK airspace data source is connected yet, so FlightDesk cannot check airspace or Flight Restriction Zones for this location." };
  },
  async temporary() {
    return { status: "unavailable", reason: "No NOTAM or temporary restriction feed is connected yet, so FlightDesk cannot check temporary restrictions for this time." };
  },
};

const DEMO_SOURCE = { name: "FlightDesk sample data", url: "/app/flight-checker", licence: "Illustrative only — not aviation data" };

const demo: AviationProvider = {
  id: "demo",
  mode: "demo",
  async airspace() {
    return {
      status: "ok",
      source: { ...DEMO_SOURCE, retrievedAt: new Date().toISOString() },
      findings: [
        { status: "caution", title: "SAMPLE: Example controlled airspace nearby", detail: "Illustrative finding to show how airspace results appear. It is not about this location." },
        { status: "info", title: "SAMPLE: No example Flight Restriction Zone", detail: "Illustrative only. A real check would list any Flight Restriction Zone that overlaps the flight area." },
      ],
    };
  },
  async temporary() {
    return {
      status: "ok",
      source: { ...DEMO_SOURCE, retrievedAt: new Date().toISOString() },
      findings: [{ status: "caution", title: "SAMPLE: Example temporary restriction", detail: "Illustrative NOTAM-style entry showing how temporary restrictions will be listed with their times." }],
    };
  },
};

export function getAviationProvider(opts: { demo: boolean }): AviationProvider {
  return opts.demo ? demo : notConnected;
}
