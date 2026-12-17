import type { LucideIcon } from "lucide-react";
import {
  Bell,
  BookOpen,
  BatteryCharging,
  BriefcaseBusiness,
  CalendarRange,
  CloudSun,
  FileText,
  LayoutDashboard,
  Map as MapIcon,
  MapPinned,
  Plane,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import type { Feature } from "@/lib/plans";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Plan feature required to create records in this module. */
  feature?: Feature;
  keywords?: string[];
};

export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: "Overview",
    items: [
      { href: "/app", label: "Dashboard", icon: LayoutDashboard, keywords: ["home", "overview"] },
      { href: "/app/notifications", label: "Notifications", icon: Bell, keywords: ["alerts", "inbox"] },
    ],
  },
  {
    title: "Flying",
    items: [
      { href: "/app/flight-checker", label: "Flight Checker", icon: MapPinned, keywords: ["airspace", "frz", "notam", "check"] },
      { href: "/app/drone-zones", label: "Drone zones map", icon: MapIcon, keywords: ["map", "airspace", "frz", "no fly", "zones"] },
      { href: "/app/weather", label: "Weather", icon: CloudSun, keywords: ["wind", "forecast"] },
      { href: "/app/missions", label: "Missions", icon: CalendarRange, feature: "missions", keywords: ["plan", "calendar", "briefing"] },
      { href: "/app/logbook", label: "Logbook", icon: BookOpen, keywords: ["flights", "hours", "log"] },
    ],
  },
  {
    title: "Fleet",
    items: [
      { href: "/app/drones", label: "Drones", icon: Plane, keywords: ["aircraft", "fleet"] },
      { href: "/app/batteries", label: "Batteries", icon: BatteryCharging, feature: "batteries", keywords: ["cycles"] },
      { href: "/app/maintenance", label: "Maintenance", icon: Wrench, feature: "maintenance", keywords: ["repairs", "inspection"] },
    ],
  },
  {
    title: "Business",
    items: [
      { href: "/app/customers", label: "Customers", icon: Users, feature: "customers", keywords: ["clients", "crm"] },
      { href: "/app/jobs", label: "Jobs", icon: BriefcaseBusiness, feature: "jobs", keywords: ["work", "schedule"] },
      { href: "/app/documents", label: "Documents", icon: FileText, feature: "documents", keywords: ["risk assessment", "reports"] },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { href: "/app/settings", label: "Settings", icon: Settings, keywords: ["account", "profile", "password", "plan"] };
export const ADMIN_ITEM: NavItem = { href: "/app/admin", label: "Admin", icon: ShieldCheck };

export function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(href + "/");
}
