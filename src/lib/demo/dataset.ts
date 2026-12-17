/**
 * SAMPLE DATA for the demo workspace and the "Preview with sample data" option.
 * Fictional aircraft, places and flights. Never used for aviation checks and
 * always rendered with a "Sample data" label.
 */
import { SYSTEM_TEMPLATES } from "@/lib/documents/system-templates";
import type { DashboardData } from "@/lib/data/dashboard";
import type { Battery, Customer, DocumentRow, Drone, FlightLog, Job, MaintenanceRecord } from "@/lib/supabase/types";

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
    batteries: DEMO_BATTERIES.filter((b) => b.condition !== "retired").map(({ id, label, charge_cycles, condition, drone_id }) => ({ id, label, charge_cycles, condition, drone_id })),
    maintenance: DEMO_MAINTENANCE.filter((m) => !m.completed && m.due_on).map(({ id, title, due_on, drone_id, kind }) => ({ id, title, due_on, drone_id, kind })),
    notifications: [
      { id: "n1", kind: "maintenance_due", title: "Maintenance overdue", body: "Replace arm motor on Legacy airframe was due 2 days ago.", href: "/app/maintenance/mt2", read_at: null, created_at: daysFromNow(0, 8) },
      { id: "n2", kind: "mission_upcoming", title: "Mission tomorrow", body: "Roof inspection · Client A at 10:30.", href: "/app/missions/m1", read_at: null, created_at: daysFromNow(0, 7) },
      { id: "n3", kind: "battery_maintenance", title: "Battery reached your cycle threshold", body: "Compact 2 is recorded at 203 charge cycles. You set a reminder at 200.", href: "/app/batteries/b4", read_at: daysFromNow(-1), created_at: daysFromNow(-1, 18) },
    ],
  };
}

// ---------- Stage 4 sample records (batteries, maintenance, Business Hub) ----------
// Fictional. Battery figures are sample values a pilot might record by hand;
// FlightDesk never reads battery telemetry.

const day = (n: number) => daysFromNow(n).slice(0, 10);
const stamp = { organisation_id: "demo", created_by: null, created_at: daysFromNow(-60), updated_at: daysFromNow(-2) };

function battery(id: string, label: string, drone_id: string | null, cycles: number, condition: Battery["condition"], extra: Partial<Battery> = {}): Battery {
  return {
    ...stamp, id, label, drone_id, serial_number: `SAMPLE-${id.toUpperCase()}`, capacity_mah: drone_id === "d2" ? 2450 : 5000,
    purchase_date: day(-400), charge_cycles: cycles, condition, retired_at: null, replaced_by: null, notes: null,
    cycle_alert_at: null, next_check_on: null, ...extra,
  };
}

export const DEMO_BATTERIES: Battery[] = [
  battery("b1", "Survey A", "d1", 42, "good", { cycle_alert_at: 200, next_check_on: day(20) }),
  battery("b2", "Survey B", "d1", 118, "fair", { cycle_alert_at: 200, next_check_on: day(4), notes: "Slight swelling noticed after storage. Watching it." }),
  battery("b3", "Compact 1", "d2", 61, "excellent", { cycle_alert_at: 200 }),
  battery("b4", "Compact 2", "d2", 203, "poor", { cycle_alert_at: 200, notes: "Shorter flight times recorded since spring." }),
  battery("b5", "Legacy pack", "d3", 310, "retired", { retired_at: day(-90), replaced_by: "b1" }),
];

function maint(id: string, drone_id: string, kind: MaintenanceRecord["kind"], title: string, extra: Partial<MaintenanceRecord> = {}): MaintenanceRecord {
  return { ...stamp, id, drone_id, battery_id: null, kind, title, performed_on: null, due_on: null, completed: false, cost_pence: null, notes: null, repeat_days: null, ...extra };
}

export const DEMO_MAINTENANCE: MaintenanceRecord[] = [
  maint("mt1", "d1", "inspection", "Propeller inspection", { due_on: day(3), repeat_days: 30 }),
  maint("mt2", "d3", "repair", "Replace arm motor (legacy airframe)", { due_on: day(-2), notes: "Motor 3 running rough. Parts ordered." }),
  maint("mt3", "d2", "firmware_update", "Firmware update check", { due_on: day(12), repeat_days: 90 }),
  maint("mt4", "d1", "propeller_replacement", "New propeller set", { performed_on: day(-27), completed: true, cost_pence: 1899 }),
  maint("mt5", "d2", "battery_replacement", "Replaced Compact 0 with Compact 2", { performed_on: day(-140), completed: true, battery_id: "b4" }),
  maint("mt6", "d1", "calibration", "Compass and IMU calibration", { performed_on: day(-45), completed: true }),
];

const contact = { address_line2: null, country_code: "GB" };
export const DEMO_CUSTOMERS: Customer[] = [
  { ...stamp, ...contact, id: "c1", name: "Alex Morgan", company: "Sample Estates Ltd", email: "alex@example.com", phone: "01632 960001", address_line1: "1 Example Street", town: "Sampleton", postcode: "AB1 2CD", notes: "Prefers early-morning shoots." },
  { ...stamp, ...contact, id: "c2", name: "Sam Patel", company: "Example Roofing", email: "sam@example.org", phone: "01632 960002", address_line1: "Unit 4, Demo Park", town: "Testford", postcode: "EF3 4GH", notes: null },
  { ...stamp, ...contact, id: "c3", name: "Jordan Lee", company: null, email: null, phone: "07700 900003", address_line1: null, town: "Sampleton", postcode: null, notes: "Wedding venue enquiry." },
];

function job(id: string, customer_id: string, title: string, status: Job["status"], extra: Partial<Job> = {}): Job {
  return { ...stamp, id, customer_id, title, status, location_label: null, latitude: null, longitude: null, scheduled_start: null, scheduled_end: null, drone_ids: [], requirements: null, notes: null, quote_pence: null, ...extra };
}

export const DEMO_JOBS: Job[] = [
  job("j1", "c2", "Roof survey, Demo Park units", "scheduled", { scheduled_start: daysFromNow(1, 10, 30), scheduled_end: daysFromNow(1, 12, 0), location_label: "Client rooftop", drone_ids: ["d1"], quote_pence: 45000, requirements: "Oblique and nadir imagery of all four roofs. Highlight damaged tiles." }),
  job("j2", "c1", "Estate marketing photography", "quoted", { scheduled_start: daysFromNow(4, 14, 0), location_label: "Country estate", drone_ids: ["d2"], quote_pence: 32000, requirements: "Golden-hour stills and a 60-second video." }),
  job("j3", "c1", "Grounds progress photos", "completed", { scheduled_start: daysFromNow(-21, 9, 0), location_label: "Country estate", drone_ids: ["d1"], quote_pence: 18000 }),
  job("j4", "c3", "Venue aerial video", "enquiry", { notes: "Asked for availability in spring." }),
];

function demoContent(templateId: string, values: Record<string, unknown>) {
  const t = SYSTEM_TEMPLATES.find((x) => x.id === templateId)!;
  return { templateName: t.name, schema: t.schema, values } as unknown as DocumentRow["content"];
}

const docStamp = { ...stamp, file_path: null };
export const DEMO_DOCUMENTS: DocumentRow[] = [
  { ...docStamp, id: "doc1", template_id: "00000000-0000-4000-8000-00000000d002", kind: "risk_assessment", title: "Risk assessment: Demo Park roof survey", job_id: "j1", mission_id: "m1", drone_id: "d1", status: "draft",
    content: demoContent("00000000-0000-4000-8000-00000000d002", {
      description: "Roof survey of four light-industrial units from a closed car park.",
      category: "Open A2",
      remote_pilot: "Demo Pilot",
      risks: [
        { hazard: "Uninvolved people in the car park", who: "Public, site staff", likelihood: 3, severity: 4, mitigation: "Cordon the take-off area; observer briefed; pause when people approach.", residual_likelihood: 1, residual_severity: 4 },
        { hazard: "Loss of link near metal roofs", who: "Crew, public", likelihood: 2, severity: 3, mitigation: "Keep line of sight; RTH height above the tallest structure.", residual_likelihood: 1, residual_severity: 3 },
      ],
    }) },
  { ...docStamp, id: "doc2", template_id: "00000000-0000-4000-8000-00000000d001", kind: "site_assessment", title: "Site assessment: Demo Park", job_id: "j1", mission_id: null, drone_id: null, status: "final",
    content: demoContent("00000000-0000-4000-8000-00000000d001", {
      site_name: "Demo Park units (sample)",
      landowner_permission: "yes",
      uninvolved_people: "yes",
      people_notes: "Staff use the car park during working hours.",
      suitability: "Suitable with mitigations",
    }) },
  { ...docStamp, id: "doc3", template_id: "00000000-0000-4000-8000-00000000d006", kind: "client_report", title: "Client report: grounds progress", job_id: "j3", mission_id: null, drone_id: null, status: "final",
    content: demoContent("00000000-0000-4000-8000-00000000d006", {
      client: "Sample Estates Ltd",
      summary: "Progress photography of the estate grounds.",
      deliverables: "42 edited stills supplied by download link.",
    }) },
];
