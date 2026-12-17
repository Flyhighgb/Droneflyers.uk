/**
 * Aircraft specifications and the pilot's own operating limits.
 * Manufacturer figures are whatever the user enters from a spec sheet (we
 * record where they came from); limits are the pilot's own choice. FlightDesk
 * never supplies default "safe" values.
 */
export type DroneSpecs = {
  manufacturer?: {
    max_wind_kmh?: number | null;
    max_flight_time_min?: number | null;
    ip_rating?: string | null;
    min_temp_c?: number | null;
    max_temp_c?: number | null;
  };
  limits?: {
    max_wind_kmh?: number | null;
    max_gust_kmh?: number | null;
    min_temp_c?: number | null;
    max_precip_prob?: number | null;
  };
};

export function parseSpecs(raw: unknown): DroneSpecs {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as DroneSpecs;
  return { manufacturer: r.manufacturer ?? {}, limits: r.limits ?? {} };
}

export const CLASS_MARKS = [
  { value: "UK0", label: "UK0" },
  { value: "UK1", label: "UK1" },
  { value: "UK2", label: "UK2" },
  { value: "UK3", label: "UK3" },
  { value: "UK4", label: "UK4" },
  { value: "UK5", label: "UK5" },
  { value: "UK6", label: "UK6" },
  { value: "C0", label: "C0 (EU mark)" },
  { value: "C1", label: "C1 (EU mark)" },
  { value: "C2", label: "C2 (EU mark)" },
  { value: "C3", label: "C3 (EU mark)" },
  { value: "C4", label: "C4 (EU mark)" },
  { value: "legacy", label: "Legacy (no class mark)" },
  { value: "privately_built", label: "Privately built" },
] as const;

export function classMarkLabel(v: string | null | undefined) {
  if (!v) return "Not set";
  return CLASS_MARKS.find((c) => c.value === v)?.label ?? v;
}

/**
 * UK ID requirements by take-off mass and camera, per the CAA table
 * (caa.co.uk "Getting what you need to fly legally", reviewed 17 Dec 2026).
 */
export function idRequirements(massG: number | null | undefined, hasCamera: boolean) {
  if (massG == null) return null;
  if (massG >= 25000) return { flyerId: "See CAA guidance", operatorId: "See CAA guidance", note: "25 kg and above is outside the simple Open Category table." };
  if (massG >= 250) return { flyerId: "Required", operatorId: "Required" };
  if (massG >= 100) return hasCamera ? { flyerId: "Required", operatorId: "Required" } : { flyerId: "Required", operatorId: "Optional" };
  return { flyerId: "Recommended", operatorId: "Optional" };
}

export const STATUS_BADGE = {
  active: { tone: "ok", label: "Active" },
  maintenance: { tone: "caution", label: "In maintenance" },
  archived: { tone: "neutral", label: "Archived" },
} as const;
