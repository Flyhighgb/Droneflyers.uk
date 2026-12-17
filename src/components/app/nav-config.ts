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
  /** Stage in which the module ships; undefined = available now. */
  stage?: number;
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
      { href: "/app/flight-checker", label: "Flight Checker", icon: MapPinned, stage: 2, keywords: ["airspace", "frz", "notam", "check"] },
      { href: "/app/weather", label: "Weather", icon: CloudSun, stage: 2, keywords: ["wind", "forecast"] },
      { href: "/app/missions", label: "Missions", icon: CalendarRange, feature: "missions", stage: 3, keywords: ["plan", "calendar"] },
      { href: "/app/logbook", label: "Logbook", icon: BookOpen, stage: 2, keywords: ["flights", "hours", "log"] },
    ],
  },
  {
    title: "Fleet",
    items: [
      { href: "/app/drones", label: "Drones", icon: Plane, stage: 2, keywords: ["aircraft", "fleet"] },
      { href: "/app/batteries", label: "Batteries", icon: BatteryCharging, feature: "batteries", stage: 4, keywords: ["cycles"] },
      { href: "/app/maintenance", label: "Maintenance", icon: Wrench, feature: "maintenance", stage: 4, keywords: ["repairs", "inspection"] },
    ],
  },
  {
    title: "Business",
    items: [
      { href: "/app/customers", label: "Customers", icon: Users, feature: "customers", stage: 4, keywords: ["clients", "crm"] },
      { href: "/app/jobs", label: "Jobs", icon: BriefcaseBusiness, feature: "jobs", stage: 4, keywords: ["work", "schedule"] },
      { href: "/app/documents", label: "Documents", icon: FileText, feature: "documents", stage: 4, keywords: ["risk assessment", "reports"] },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { href: "/app/settings", label: "Settings", icon: Settings, keywords: ["account", "profile", "password", "plan"] };
export const ADMIN_ITEM: NavItem = { href: "/app/admin", label: "Admin", icon: ShieldCheck, stage: 5 };

export function isActive(pathname: string, href: string) {
  return href === "/app" ? pathname === "/app" : pathname === href || pathname.startsWith(href + "/");
}
