/**
 * SAMPLE DATA for the demo workspace and the "Preview with sample data" option.
 * Fictional aircraft, places and flights. Never used for aviation checks and
 * always rendered with a "Sample data" label.
 */
import type { DashboardData } from "@/lib/data/dashboard";
import type { Drone, FlightLog } from "@/lib/supabase/types";

function daysFromNow(days: number, hour = 10, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const now = () => new Date().toISOString();

function demoDrone(id: string, nickname: string, manufacturer: string, model: string, class_mark: string, mass: number, status: Drone["status"], limits: Record<string, number> = {}): Drone {
  return {
    id, organisation_id: "demo", created_by: null, nickname, manufacturer, model, serial_number: `SAMPLE-${id.toUpperCase()}`,
    takeoff_mass_g: mass, class_mark, has_camera: true, remote_id: class_mark === "UK2" ? true : null, purchase_date: null,
    warranty_expires: null, warranty_notes: null, operator_id_displayed: null,
    specs: { manufacturer: {}, limits }, specs_source: null, image_path: null, status, notes: "Sample aircraft for the demo workspace.",
    created_at: now(), updated_at: now(),
  };
}

export const DEMO_DRONES: Drone[] = [
  // Sample operating limits, as a pilot might record them. Not recommendations.
  demoDrone("d1", "Survey quad", "Sample", "Mid-size survey drone", "UK2", 900, "active", { max_wind_kmh: 28, max_gust_kmh: 36, min_temp_c: 0 }),
  demoDrone("d2", "Compact camera drone", "Sample", "Sub-250 g camera drone", "UK0", 245, "active"),
  demoDrone("d3", "Legacy airframe", "Sample", "Legacy quadcopter", "legacy", 1400, "maintenance"),
];

const DRONES = DEMO_DRONES.map((d) => ({ id: d.id, name: d.nickname!, model: `${d.manufacturer} ${d.model}`, class_mark: d.class_mark, status: d.status }));

// Deterministic pseudo-random so the demo looks the same on every load.
function seeded(n: number) {
  const x = Math.sin(n * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

function buildFlights() {
  const flights: DashboardData["flights"] = [];
  let id = 0;
  for (let day = 175; day >= 1; day--) {
    const r = seeded(day);
    if (r < 0.62) continue;
    const drone = DRONES[Math.floor(seeded(day + 7) * 3)];
    flights.push({
      id: `f${id++}`,
      started_at: daysFromNow(-day, 9 + Math.floor(seeded(day + 3) * 8)),
      duration_min: 8 + Math.floor(seeded(day + 11) * 26),
      drone_id: drone.id,
      location_label: ["Coastal path site", "Farm survey field", "Club flying field", "Client rooftop", "Practice field"][Math.floor(seeded(day + 5) * 5)],
      purpose: ["Photography", "Practice", "Inspection", "Survey", "Recreational"][Math.floor(seeded(day + 13) * 5)],
    });
  }
  return flights.reverse();
}

export function getDemoFlights(): FlightLog[] {
  return buildFlights().map((f) => ({
    ...f, organisation_id: "demo", created_by: null, mission_id: null, pilot_id: null, pilot_name: "Demo Pilot",
    latitude: null, longitude: null, weather_summary: null, notes: null, created_at: f.started_at, updated_at: f.started_at,
  }));
}

export function getDemoDashboard(): DashboardData {
  return {
    mode: "demo",
    drones: DRONES,
    flights: buildFlights(),
    missions: [
      { id: "m1", name: "Roof inspection · Client A", scheduled_start: daysFromNow(1, 10, 30), location_label: "Client rooftop", status: "planned", drone_id: "d1" },
      { id: "m2", name: "Estate photography", scheduled_start: daysFromNow(4, 14, 0), location_label: "Country estate", status: "planned", drone_id: "d2" },
      { id: "m3", name: "Practice: orbit shots", scheduled_start: daysFromNow(9, 9, 0), location_label: "Club flying field", status: "draft", drone_id: "d2" },
    ],
    batteries: [
      { id: "b1", label: "Survey A", charge_cycles: 42, condition: "good", drone_id: "d1" },
      { id: "b2", label: "Survey B", charge_cycles: 118, condition: "fair", drone_id: "d1" },
      { id: "b3", label: "Compact 1", charge_cycles: 61, condition: "excellent", drone_id: "d2" },
      { id: "b4", label: "Compact 2", charge_cycles: 203, condition: "poor", drone_id: "d2" },
    ],
    maintenance: [
      { id: "mt1", title: "Propeller inspection", due_on: daysFromNow(3).slice(0, 10), drone_id: "d1", kind: "inspection" },
      { id: "mt2", title: "Replace arm motor (legacy airframe)", due_on: daysFromNow(-2).slice(0, 10), drone_id: "d3", kind: "repair" },
      { id: "mt3", title: "Firmware update check", due_on: daysFromNow(12).slice(0, 10), drone_id: "d2", kind: "firmware_update" },
    ],
    notifications: [
      { id: "n1", kind: "maintenance_due", title: "Maintenance overdue", body: "Replace arm motor on Legacy airframe was due 2 days ago.", href: "/app/maintenance", read_at: null, created_at: daysFromNow(0, 8) },
      { id: "n2", kind: "mission_upcoming", title: "Mission tomorrow", body: "Roof inspection · Client A at 10:30.", href: "/app/missions", read_at: null, created_at: daysFromNow(0, 7) },
      { id: "n3", kind: "battery_maintenance", title: "Battery nearing end of life", body: "Compact 2 has passed 200 charge cycles.", href: "/app/batteries", read_at: daysFromNow(-1), created_at: daysFromNow(-1, 18) },
    ],
  };
}
