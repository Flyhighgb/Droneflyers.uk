"use client";

import { useState } from "react";
import { BookOpen, CloudSun, MapPinned, Plane, Battery, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { MapIllustration } from "./map-illustration";

const TABS = [
  { id: "check", label: "Flight Checker", icon: MapPinned },
  { id: "weather", label: "Weather", icon: CloudSun },
  { id: "logbook", label: "Logbook", icon: BookOpen },
  { id: "fleet", label: "Fleet", icon: Plane },
] as const;

type TabId = (typeof TABS)[number]["id"];

// Illustrative values only. Labelled "Sample data" in the UI.
const HOURS = ["06", "08", "10", "12", "14", "16", "18", "20"];
const WIND = [8, 10, 13, 17, 19, 16, 12, 9];
const GUST = [14, 17, 21, 27, 30, 26, 19, 15];
const MONTHS = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LOG_HOURS = [3.2, 4.6, 2.8, 3.9, 1.7, 2.4];

export function InteractivePreview() {
  const [tab, setTab] = useState<TabId>("check");

  return (
    <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-card">
      <div role="tablist" aria-label="Product preview" className="flex gap-1 overflow-x-auto border-b border-line bg-surface-2/60 p-1.5">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={cn(
              "flex items-center gap-2 rounded-lg px-3.5 py-2 text-[13px] font-medium whitespace-nowrap transition-colors",
              tab === t.id ? "bg-surface-3 text-ink shadow-card" : "text-muted hover:text-ink",
            )}
          >
            <t.icon className="size-4" /> {t.label}
          </button>
        ))}
        <span className="ml-auto hidden items-center self-center pr-2 text-[11px] text-demo sm:flex">Sample data · illustrative</span>
      </div>

      <div className="min-h-[360px] p-4 sm:p-6" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "check" && (
          <div className="grid gap-4 md:grid-cols-5">
            <div className="relative overflow-hidden rounded-xl border border-line md:col-span-3">
              <MapIllustration className="aspect-[16/11]" />
            </div>
            <div className="space-y-2.5 md:col-span-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-subtle">Briefing sections</p>
              {[
                ["Airspace restrictions", "Controlled airspace, FRZs, danger and restricted areas"],
                ["Temporary restrictions", "Restricted Areas (Temporary) and drone-relevant NOTAMs"],
                ["Take-off & landing", "Landowner permission is separate from airspace"],
                ["Operational requirements", "Flyer ID, Operator ID, category and class mark"],
                ["Weather", "Wind, gusts, precipitation, visibility and light"],
              ].map(([t, d]) => (
                <div key={t} className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-3">
                  <p className="text-[13px] font-medium text-ink">{t}</p>
                  <p className="mt-0.5 text-[12px] text-muted">{d}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "weather" && (
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-subtle">Hourly wind and gusts</p>
                <p className="mt-1 text-sm text-ink-2">Compared against the limit you set for your aircraft</p>
              </div>
              <div className="flex items-center gap-4 text-[12px] text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-brand" />Wind</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-cyan/50" />Gust</span>
                <span className="flex items-center gap-1.5"><span className="h-px w-4 border-t border-dashed border-caution" />Your limit</span>
              </div>
            </div>
            <div className="relative mt-6 flex h-56 items-end gap-2 sm:gap-4">
              <div className="absolute inset-x-0 border-t border-dashed border-caution/70" style={{ bottom: `${(24 / 34) * 100}%` }} aria-hidden>
                <span className="absolute -top-5 right-0 text-[11px] text-caution">24 km/h (example limit)</span>
              </div>
              {HOURS.map((h, i) => (
                <div key={h} className="group flex flex-1 flex-col items-center gap-2">
                  <div className="relative flex h-48 w-full items-end justify-center gap-1">
                    <div className="w-full max-w-4 rounded-t-[4px] bg-brand transition-opacity group-hover:opacity-90" style={{ height: `${(WIND[i] / 34) * 100}%` }} title={`${h}:00 wind ${WIND[i]} km/h`} />
                    <div className="w-full max-w-4 rounded-t-[4px] bg-cyan/50" style={{ height: `${(GUST[i] / 34) * 100}%` }} title={`${h}:00 gust ${GUST[i]} km/h`} />
                  </div>
                  <span className="text-[11px] tabular-nums text-subtle">{h}:00</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "logbook" && (
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-3">
              {[
                { k: "Total flight time", v: "18h 36m", icon: Clock },
                { k: "Flights logged", v: "64", icon: BookOpen },
                { k: "Average flight", v: "17m", icon: Clock },
              ].map((s) => (
                <div key={s.k} className="rounded-xl border border-line bg-surface-2/60 p-4">
                  <p className="flex items-center gap-2 text-[12px] text-muted"><s.icon className="size-3.5" />{s.k}</p>
                  <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{s.v}</p>
                </div>
              ))}
            </div>
            <div className="rounded-xl border border-line bg-surface-2/60 p-4 md:col-span-2">
              <p className="text-[12px] text-muted">Flight hours by month</p>
              <div className="mt-4 flex h-52 items-end gap-3">
                {MONTHS.map((m, i) => (
                  <div key={m} className="flex flex-1 flex-col items-center gap-2">
                    <span className="text-[11px] tabular-nums text-ink-2">{LOG_HOURS[i]}h</span>
                    <div className="w-full rounded-t-[4px] bg-gradient-to-t from-brand to-[#6aa0ff]" style={{ height: `${(LOG_HOURS[i] / 5) * 160}px` }} />
                    <span className="text-[11px] text-subtle">{m}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "fleet" && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { name: "Survey quad", cls: "UK2", hrs: "9h 12m", bat: 4, status: "Active" },
              { name: "Compact camera drone", cls: "UK0", hrs: "6h 40m", bat: 3, status: "Active" },
              { name: "Legacy airframe", cls: "Legacy", hrs: "2h 44m", bat: 2, status: "Maintenance due" },
            ].map((d) => (
              <div key={d.name} className="rounded-xl border border-line bg-surface-2/60 p-4">
                <div className="flex items-center justify-between">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-[#8fb3ff]"><Plane className="size-4" /></span>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px]", d.status === "Active" ? "bg-ok-soft text-ok" : "bg-caution-soft text-caution")}>{d.status}</span>
                </div>
                <p className="mt-3 text-sm font-medium">{d.name}</p>
                <p className="text-[12px] text-muted">Class {d.cls}</p>
                <div className="mt-3 flex items-center gap-4 border-t border-line pt-3 text-[12px] text-ink-2">
                  <span className="flex items-center gap-1.5"><Clock className="size-3.5 text-muted" />{d.hrs}</span>
                  <span className="flex items-center gap-1.5"><Battery className="size-3.5 text-muted" />{d.bat} batteries</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
