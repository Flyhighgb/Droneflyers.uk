import type { LucideIcon } from "lucide-react";
import { BookOpen, BriefcaseBusiness, CalendarRange, CloudSun, MapPinned, Plane } from "lucide-react";

export interface FeatureContent {
  slug: string;
  name: string;
  icon: LucideIcon;
  eyebrow: string;
  headline: string;
  summary: string;
  points: { title: string; body: string }[];
  plan: string;
  note?: string;
}

export const FEATURES: FeatureContent[] = [
  {
    slug: "flight-checker",
    name: "Flight Checker",
    icon: MapPinned,
    eyebrow: "Signature feature",
    headline: "Know what applies before you take off.",
    summary:
      "Search a UK postcode or drop a pin, choose your date, time, aircraft and height, and get a structured briefing built from published UK aviation data, with every source and retrieval time shown.",
    points: [
      { title: "Airspace, clearly separated", body: "Controlled airspace, Flight Restriction Zones, danger, restricted and prohibited areas are listed separately from temporary restrictions and NOTAMs." },
      { title: "Three honest result states", body: "No restriction identified in the available data, caution, or restriction identified. A clear map is never presented as permission to fly." },
      { title: "Permissions you still need", body: "Take-off and landing permission, landowner permission and your own operational requirements are called out as separate checks." },
      { title: "A record of every check", body: "Location, time, aircraft, data sources, retrieval timestamp, result and warnings are saved to your account for your records." },
    ],
    plan: "Basic checks on Free. Full briefings on Pro and above.",
    note: "Live aviation data is being connected. Until a verified source is live, the checker runs in clearly labelled demonstration mode.",
  },
  {
    slug: "weather",
    name: "Weather Intelligence",
    icon: CloudSun,
    eyebrow: "Weather for drone pilots",
    headline: "Weather that speaks drone.",
    summary:
      "Hourly wind, gusts, direction, rain probability, visibility, cloud and daylight in one view, compared against the limits you set for each aircraft.",
    points: [
      { title: "Aircraft-specific view", body: "Pick a drone and see forecast conditions against its manufacturer specification or your own, more conservative, limits." },
      { title: "Hour-by-hour", body: "Plan the window, not the day. Charts show how wind and gusts build through the day." },
      { title: "Freshness on show", body: "Every forecast displays its provider, issue time and when it was retrieved." },
      { title: "No invented limits", body: "We never apply a universal 'safe wind speed'. You stay in control of the thresholds that suit your aircraft and experience." },
    ],
    plan: "Basic summary on Free. Full weather intelligence on Pro and above.",
  },
  {
    slug: "mission-planner",
    name: "Mission Planner",
    icon: CalendarRange,
    eyebrow: "Plan with confidence",
    headline: "Every mission, planned properly.",
    summary:
      "Name the mission, pick the site and aircraft, set height and duration, add objectives and notes, run a flight check, review weather and work through your pre-flight checklist.",
    points: [
      { title: "Calendar, list and map", body: "See what's coming up in the view that suits you." },
      { title: "Built-in checks", body: "Run the Flight Checker and weather review straight from the mission." },
      { title: "Reusable", body: "Duplicate a mission for repeat sites and mark missions completed or cancelled." },
      { title: "From plan to logbook", body: "Turn a completed mission into a flight record in one step." },
    ],
    plan: "Pro and above.",
    note: "FlightDesk does not control aircraft or upload waypoints. Planning stays on the ground.",
  },
  {
    slug: "logbook",
    name: "Digital Flight Logbook",
    icon: BookOpen,
    eyebrow: "Your flying record",
    headline: "A logbook you'll actually keep.",
    summary:
      "Record flights in seconds or create them from completed missions. FlightDesk totals your hours, flights and activity by aircraft automatically.",
    points: [
      { title: "Fast entry", body: "Aircraft, date, duration, location, purpose, weather, pilot and notes." },
      { title: "Automatic totals", body: "Total hours, number of flights, average duration and monthly activity." },
      { title: "Charts that matter", body: "See how much you fly and which aircraft you use." },
      { title: "Export", body: "Download PDF and CSV reports for your own records or a client." },
    ],
    plan: "Basic logbook on Free. Full history and exports on Pro and above.",
  },
  {
    slug: "drone-management",
    name: "Drone Management",
    icon: Plane,
    eyebrow: "Your fleet, organised",
    headline: "Every aircraft, battery and repair in one place.",
    summary:
      "Register each drone with its class mark, weight, serial number and specifications. Track batteries, charge cycles and maintenance, with reminders when something is due.",
    points: [
      { title: "Aircraft profiles", body: "Flight history, total hours, maintenance history, batteries and documents for each drone." },
      { title: "Battery records", body: "Charge cycles, condition, notes and replacements. Entered by you, not read from hardware." },
      { title: "Maintenance tracking", body: "Inspections, propeller changes, repairs and equipment issues, with due-date reminders." },
      { title: "Archive, don't lose", body: "Retire an aircraft without losing its history." },
    ],
    plan: "One drone on Free. Unlimited drones, batteries and maintenance on Pro and above.",
  },
  {
    slug: "business-hub",
    name: "Professional Business Hub",
    icon: BriefcaseBusiness,
    eyebrow: "For commercial operators",
    headline: "Run your drone business from the same desk.",
    summary:
      "Customers, jobs, scheduling and operational documentation sit alongside your missions, aircraft and logbook, so nothing has to be copied between tools.",
    points: [
      { title: "Customers and jobs", body: "Contact details, addresses, notes and job history. Track jobs from enquiry to completion." },
      { title: "Documentation workflows", body: "Editable site assessments, risk assessments, pre-flight checklists, post-flight and client reports." },
      { title: "Professional PDFs", body: "Export documents and reports with your business details." },
      { title: "Your procedures stay yours", body: "Templates are a starting point. They do not replace your approved procedures or guarantee regulatory compliance." },
    ],
    plan: "Professional and Teams.",
  },
];

export function getFeature(slug: string) {
  return FEATURES.find((f) => f.slug === slug);
}
