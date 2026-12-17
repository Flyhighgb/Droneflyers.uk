"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Search } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { NAV_SECTIONS, SETTINGS_ITEM, type NavItem } from "./nav-config";

type Command = { id: string; label: string; group: string; href: string; icon: NavItem["icon"]; keywords: string };

const COMMANDS: Command[] = [
  ...NAV_SECTIONS.flatMap((s) =>
    s.items.map((i) => ({ id: i.href, label: i.label, group: s.title, href: i.href, icon: i.icon, keywords: (i.keywords ?? []).join(" ") })),
  ),
  { id: "settings", label: "Settings", group: "Account", href: SETTINGS_ITEM.href, icon: SETTINGS_ITEM.icon, keywords: (SETTINGS_ITEM.keywords ?? []).join(" ") },
  { id: "security", label: "Change password", group: "Account", href: "/app/settings#security", icon: SETTINGS_ITEM.icon, keywords: "password security" },
  { id: "pricing", label: "Plans and pricing", group: "Account", href: "/pricing", icon: SETTINGS_ITEM.icon, keywords: "upgrade subscription billing" },
];

export function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return COMMANDS;
    return COMMANDS.filter((c) => `${c.label} ${c.group} ${c.keywords}`.toLowerCase().includes(q));
  }, [query]);

  function setOpen(v: boolean) {
    if (!v) {
      setQuery("");
      setIndex(0);
    }
    onOpenChange(v);
  }

  function go(cmd?: Command) {
    if (!cmd) return;
    setOpen(false);
    router.push(cmd.href);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title="Search FlightDesk" hideClose className="max-w-xl overflow-hidden p-0">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="size-4 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(i + 1, results.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(results[index]);
              }
            }}
            placeholder="Search pages and actions…"
            className="h-12 flex-1 bg-transparent text-[14.5px] text-ink outline-none placeholder:text-subtle"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-results"
            aria-activedescendant={results[index] ? `cmd-${results[index].id}` : undefined}
          />
          <Kbd>Esc</Kbd>
        </div>
        <ul ref={listRef} id="command-results" role="listbox" className="max-h-[360px] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-muted">No matches for &ldquo;{query}&rdquo;</li>}
          {results.map((cmd, i) => (
            <li
              key={cmd.id}
              id={`cmd-${cmd.id}`}
              role="option"
              aria-selected={i === index}
              onMouseEnter={() => setIndex(i)}
              onClick={() => go(cmd)}
              className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px]", i === index ? "bg-white/[0.07] text-ink" : "text-ink-2")}
            >
              <cmd.icon className="size-4 text-muted" strokeWidth={1.75} />
              <span className="flex-1">{cmd.label}</span>
              <span className="text-[11.5px] text-subtle">{cmd.group}</span>
              {i === index && <CornerDownLeft className="size-3.5 text-subtle" />}
            </li>
          ))}
        </ul>
        <div className="border-t border-line px-4 py-2.5 text-[11.5px] text-subtle">Searching your drones, missions and flight records arrives with those modules.</div>
      </DialogContent>
    </Dialog>
  );
}
