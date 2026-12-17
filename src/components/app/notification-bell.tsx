"use client";

import Link from "next/link";
import { Bell, BellOff } from "lucide-react";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDistanceToNowStrict } from "date-fns";
import { cn } from "@/lib/utils";
import { useShell } from "./shell-context";

export type BellItem = { id: string; title: string; body: string | null; href: string | null; read_at: string | null; created_at: string };

export function NotificationBell({ items }: { items: BellItem[] }) {
  const shell = useShell();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="relative flex size-9 items-center justify-center rounded-lg text-muted hover:bg-white/[0.05] hover:text-ink" aria-label={`Notifications${shell.unread ? `, ${shell.unread} unread` : ""}`}>
          <Bell className="size-[18px]" strokeWidth={1.75} />
          {shell.unread > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-brand ring-2 ring-canvas" />}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[22rem] p-0">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-[13.5px] font-medium">Notifications</p>
          {shell.mode === "demo" && <span className="text-[11px] text-demo">Sample data</span>}
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-10 text-center">
            <BellOff className="size-5 text-subtle" />
            <p className="mt-3 text-[13px] font-medium">You&apos;re all caught up</p>
            <p className="mt-1 text-[12.5px] text-muted">We&apos;ll only notify you when something relevant happens, such as maintenance falling due or an upcoming mission.</p>
          </div>
        ) : (
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {items.slice(0, 6).map((n) => (
              <li key={n.id}>
                <PopoverClose asChild>
                  <Link href={n.href ?? "/app/notifications"} className="flex gap-3 px-4 py-3 hover:bg-white/[0.03]">
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-brand")} />
                    <span className="flex-1">
                      <span className="block text-[13px] font-medium text-ink">{n.title}</span>
                      {n.body && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{n.body}</span>}
                      <span className="mt-1 block text-[11.5px] text-subtle">{formatDistanceToNowStrict(new Date(n.created_at), { addSuffix: true })}</span>
                    </span>
                  </Link>
                </PopoverClose>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-line p-2">
          <PopoverClose asChild>
            <Link href="/app/notifications" className="block rounded-lg px-3 py-2 text-center text-[12.5px] text-[#8fb3ff] hover:bg-white/[0.04]">
              View all notifications
            </Link>
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
}
