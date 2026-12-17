"use client";

import { useEffect, useState, useTransition } from "react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { saveDashboardPrefs } from "@/app/app/actions";
import { useLocalStorage } from "@/lib/use-local-storage";

export const WIDGETS = [
  { id: "stats", label: "Key figures" },
  { id: "quick-check", label: "Quick flight check" },
  { id: "weather", label: "Weather summary" },
  { id: "activity", label: "Flight activity charts" },
  { id: "missions", label: "Upcoming missions" },
  { id: "recent", label: "Recent flights" },
  { id: "fleet", label: "Drones and aircraft usage" },
  { id: "batteries", label: "Battery health" },
  { id: "maintenance", label: "Maintenance reminders" },
  { id: "notifications", label: "Notifications" },
] as const;

export type WidgetId = (typeof WIDGETS)[number]["id"];
const LOCAL_KEY = "fd:dashboard-hidden";

function parseHidden(raw: string | null): WidgetId[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function DashboardCustomiser({ initialHidden, persist }: { initialHidden: WidgetId[]; persist: "server" | "local" }) {
  const [serverHidden, setServerHidden] = useState<WidgetId[]>(initialHidden);
  const [localRaw, setLocalRaw] = useLocalStorage(LOCAL_KEY);
  const [, start] = useTransition();
  const hidden = persist === "local" ? parseHidden(localRaw) : serverHidden;

  useEffect(() => {
    document.querySelectorAll<HTMLElement>("[data-widget]").forEach((el) => {
      el.hidden = hidden.includes(el.dataset.widget as WidgetId);
    });
  }, [hidden]);

  function toggle(id: WidgetId, visible: boolean) {
    const next = visible ? hidden.filter((h) => h !== id) : [...hidden, id];
    if (persist === "local") {
      setLocalRaw(JSON.stringify(next));
      return;
    }
    setServerHidden(next);
    start(async () => {
      const res = await saveDashboardPrefs({ hidden: next });
      if (!res.ok) toast.error("Couldn't save your dashboard layout", { description: res.error });
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm">
          <SlidersHorizontal /> Customise
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-64">
        <DropdownMenuLabel>Show on dashboard</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {WIDGETS.map((w) => (
          <DropdownMenuCheckboxItem key={w.id} checked={!hidden.includes(w.id)} onCheckedChange={(v) => toggle(w.id, Boolean(v))} onSelect={(e) => e.preventDefault()}>
            {w.label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
