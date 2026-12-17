"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronsLeft, ChevronsRight, Lock } from "lucide-react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { Tooltip } from "@/components/ui/tooltip";
import { hasFeature, minTierFor } from "@/lib/plans";
import { cn } from "@/lib/utils";
import { ADMIN_ITEM, NAV_SECTIONS, SETTINGS_ITEM, isActive, type NavItem } from "./nav-config";
import { useShell } from "./shell-context";

function NavLink({ item, collapsed, onNavigate }: { item: NavItem; collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const shell = useShell();
  const active = isActive(pathname, item.href);
  const locked = item.feature ? !hasFeature(shell.tier, item.feature) : false;
  const badge = locked ? minTierFor(item.feature!).short : item.stage ? "Soon" : null;

  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px] transition-colors",
        active ? "bg-white/[0.07] text-ink" : "text-muted hover:bg-white/[0.04] hover:text-ink",
        collapsed && "justify-center px-0",
      )}
    >
      {active && <span className="absolute -left-3 top-1.5 bottom-1.5 w-0.5 rounded-full bg-brand" aria-hidden />}
      <item.icon className={cn("size-[18px] shrink-0", active ? "text-[#8fb3ff]" : "text-subtle group-hover:text-ink-2")} strokeWidth={1.75} />
      {!collapsed && (
        <>
          <span className="flex-1 truncate">{item.label}</span>
          {item.href === "/app/notifications" && shell.unread > 0 ? (
            <span className="rounded-full bg-brand px-1.5 text-[11px] font-medium leading-[18px] text-white tabular-nums">{shell.unread}</span>
          ) : badge ? (
            <span className={cn("flex items-center gap-1 rounded px-1.5 text-[10.5px] leading-[18px]", locked ? "bg-brand-soft text-[#a9c3ff]" : "bg-white/[0.05] text-subtle")}>
              {locked && <Lock className="size-2.5" />}
              {badge}
            </span>
          ) : null}
        </>
      )}
    </Link>
  );

  return collapsed ? <Tooltip content={item.label}>{link}</Tooltip> : link;
}

export function SidebarNav({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const shell = useShell();
  return (
    <nav aria-label="Application" className="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-4">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title}>
          {!collapsed && <p className="mb-1.5 px-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-subtle/80">{section.title}</p>}
          <div className="flex flex-col gap-0.5">
            {section.items.map((item) => (
              <NavLink key={item.href} item={item} collapsed={collapsed} onNavigate={onNavigate} />
            ))}
          </div>
        </div>
      ))}
      <div className="mt-auto flex flex-col gap-0.5 pt-4">
        {shell.isPlatformAdmin && <NavLink item={ADMIN_ITEM} collapsed={collapsed} onNavigate={onNavigate} />}
        <NavLink item={SETTINGS_ITEM} collapsed={collapsed} onNavigate={onNavigate} />
      </div>
    </nav>
  );
}

export function Sidebar({ collapsed, onToggle }: { collapsed: boolean; onToggle: () => void }) {
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface/60 transition-[width] duration-200 ease-out lg:flex",
        collapsed ? "w-[68px]" : "w-[248px]",
      )}
    >
      <div className={cn("flex h-14 items-center border-b border-line", collapsed ? "justify-center" : "px-5")}>
        {collapsed ? (
          <Link href="/app" aria-label="Dashboard">
            <LogoMark />
          </Link>
        ) : (
          <Logo href="/app" />
        )}
      </div>
      <SidebarNav collapsed={collapsed} />
      <div className={cn("border-t border-line p-3", collapsed && "flex justify-center")}>
        <button
          onClick={onToggle}
          className="flex h-8 items-center gap-2 rounded-lg px-2.5 text-[12.5px] text-subtle hover:bg-white/[0.04] hover:text-ink"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
          {!collapsed && "Collapse"}
        </button>
      </div>
    </aside>
  );
}
