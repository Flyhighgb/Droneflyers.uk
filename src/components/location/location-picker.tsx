"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Bookmark, BookmarkPlus, Crosshair, Loader2, MapPin, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { FlightMap } from "./flight-map";
import { formatCoords, inUkBounds, parseCoordinates, type PickedLocation, type SavedLocation } from "@/lib/location";
import { deleteLocation, saveLocation } from "@/app/app/locations/actions";
import { cn } from "@/lib/utils";

type Result = { label: string; detail: string; lat: number; lon: number };

export function LocationPicker({
  value,
  onChange,
  saved,
  canSave,
  saveLimitNote,
  radiusM,
  mapClassName,
  initialQuery,
  initialView,
  cooperativeGestures,
}: {
  value: PickedLocation | null;
  onChange: (loc: PickedLocation) => void;
  saved: SavedLocation[];
  canSave: boolean;
  saveLimitNote?: string | null;
  radiusM?: number;
  mapClassName?: string;
  initialQuery?: string;
  initialView?: { lat: number; lon: number; zoom: number };
  cooperativeGestures?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState(initialQuery ?? "");
  const [results, setResults] = useState<Result[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoRan = useRef(false);

  async function search(q: string, pickFirst = false) {
    const coords = parseCoordinates(q);
    if (coords) {
      setResults([]);
      setOpen(false);
      onChange({ ...coords, label: formatCoords(coords.lat, coords.lon) });
      return;
    }
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    setError(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q.trim())}`);
      const body = (await res.json()) as { results?: Result[]; error?: string };
      if (!res.ok) throw new Error(body.error ?? "Search failed.");
      const r = body.results ?? [];
      setResults(r);
      setActive(0);
      if (pickFirst && r[0]) choose(r[0]);
      else setOpen(true);
      if (!r.length) setError("No UK places found. Try a postcode, a town name or coordinates like 51.5, -0.12.");
    } catch (e) {
      setResults([]);
      setError(e instanceof Error ? e.message : "Location search is unavailable. Pick a point on the map or enter coordinates.");
    } finally {
      setSearching(false);
    }
  }

  function choose(r: Result) {
    setQuery(r.label);
    setOpen(false);
    setError(null);
    onChange({ lat: r.lat, lon: r.lon, label: [r.label, r.detail.split(" · ").at(-2)].filter(Boolean).join(", ").slice(0, 120) });
  }

  // A place passed from the dashboard quick check is resolved once on arrival.
  useEffect(() => {
    if (initialQuery && !value && !autoRan.current) {
      autoRan.current = true;
      void search(initialQuery, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onType(v: string) {
    setQuery(v);
    if (timer.current) clearTimeout(timer.current);
    if (parseCoordinates(v)) return;
    timer.current = setTimeout(() => void search(v), 350);
  }

  function useMyLocation() {
    if (!("geolocation" in navigator)) {
      setError("Your browser doesn't support location access.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 1e5) / 1e5;
        const lon = Math.round(pos.coords.longitude * 1e5) / 1e5;
        let label = "My location";
        try {
          const r = await fetch(`/api/geocode?lat=${lat}&lon=${lon}`);
          const b = (await r.json()) as { label?: string | null };
          if (b.label) label = b.label;
        } catch {}
        setLocating(false);
        setQuery(label);
        onChange({ lat, lon, label });
      },
      (err) => {
        setLocating(false);
        setError(err.code === err.PERMISSION_DENIED ? "Location permission was refused. Search for a place instead." : "We couldn't get your location.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  const isSaved = value && saved.some((s) => Math.abs(s.latitude - value.lat) < 1e-4 && Math.abs(s.longitude - value.lon) < 1e-4);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Label htmlFor={`${id}-q`}>Location</Label>
        <div className="mt-1.5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input
              id={`${id}-q`}
              value={query}
              onChange={(e) => onType(e.target.value)}
              onFocus={() => results.length && setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 150)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, results.length - 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (open && results[active]) choose(results[active]);
                  else void search(query, true);
                } else if (e.key === "Escape") setOpen(false);
              }}
              placeholder="Postcode, place or coordinates"
              className="pl-9"
              role="combobox"
              aria-expanded={open}
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              autoComplete="off"
            />
            {searching && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-subtle" />}
          </div>
          <Button type="button" variant="secondary" onClick={useMyLocation} disabled={locating} aria-label="Use my location" title="Use my location">
            {locating ? <Loader2 className="animate-spin" /> : <Crosshair />}
            <span className="hidden sm:inline">My location</span>
          </Button>
        </div>
        {open && results.length > 0 && (
          <ul id={`${id}-list`} role="listbox" className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-auto rounded-xl border border-line-strong bg-elevated p-1 shadow-xl">
            {results.map((r, i) => (
              <li
                key={`${r.label}-${r.lat}-${r.lon}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(r);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn("flex cursor-pointer items-start gap-2 rounded-lg px-3 py-2 text-[13px]", i === active && "bg-white/[0.06]")}
              >
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-subtle" />
                <span>
                  <span className="font-medium text-ink">{r.label}</span>
                  <span className="block text-[12px] text-muted">{r.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p role="alert" className="mt-1.5 text-[12.5px] text-caution">
            {error}
          </p>
        )}
      </div>

      {saved.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Saved locations">
          <span className="mr-1 text-[12px] text-subtle">Saved:</span>
          {saved.map((s) => (
            <span key={s.id} className="group inline-flex items-center rounded-full border border-line bg-surface-2 text-[12.5px]">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-l-full py-1 pl-2.5 pr-2 hover:text-ink"
                onClick={() => {
                  setQuery(s.name);
                  onChange({ lat: s.latitude, lon: s.longitude, label: s.name, postcode: s.postcode });
                }}
              >
                <Bookmark className="size-3 text-[#8fb3ff]" /> {s.name}
              </button>
              {!s.sample && canSave && (
                <button
                  type="button"
                  className="rounded-r-full py-1 pl-1 pr-2 text-subtle hover:text-danger"
                  aria-label={`Remove saved location ${s.name}`}
                  disabled={pending}
                  onClick={() =>
                    startTransition(async () => {
                      const r = await deleteLocation(s.id);
                      if (r.error) toast.error(r.error);
                      else toast.success("Location removed");
                    })
                  }
                >
                  <Trash2 className="size-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      <FlightMap
        lat={value?.lat ?? null}
        lon={value?.lon ?? null}
        radiusM={radiusM}
        airspace
        initialView={initialView}
        cooperativeGestures={cooperativeGestures}
        onPick={(lat, lon) => {
          const label = formatCoords(lat, lon);
          setQuery(label);
          onChange({ lat, lon, label });
        }}
        className={cn("h-72 sm:h-80", mapClassName)}
      />

      {value && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <p className="text-muted">
            <span className="font-medium text-ink-2">{value.label}</span> · <span className="tabular-nums">{formatCoords(value.lat, value.lon)}</span>
            {!inUkBounds(value.lat, value.lon) && <span className="ml-2 text-caution">Outside the UK: FlightDesk&apos;s guidance covers UK rules only.</span>}
          </p>
          {canSave && !isSaved && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await saveLocation({ name: value.label, lat: value.lat, lon: value.lon, postcode: value.postcode ?? null });
                  if (r.error) toast.error(r.error);
                  else toast.success("Location saved");
                })
              }
            >
              <BookmarkPlus /> Save location
            </Button>
          )}
          {!canSave && saveLimitNote && <span className="text-subtle">{saveLimitNote}</span>}
        </div>
      )}
    </div>
  );
}
