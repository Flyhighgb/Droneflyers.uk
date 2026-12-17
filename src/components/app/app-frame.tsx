"use client";

import { useEffect, useState } from "react";
import { useLocalStorage } from "@/lib/use-local-storage";
import { FlaskConical, Menu, Search } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { Logo } from "@/components/brand/logo";
import { Kbd } from "@/components/ui/misc";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar, SidebarNav } from "./sidebar";
import { CommandMenu } from "./command-menu";
import { NotificationBell, type BellItem } from "./notification-bell";
import { UserMenu } from "./user-menu";
import { ShellProvider, type ShellInfo } from "./shell-context";

const COLLAPSE_KEY = "fd:sidebar-collapsed";

export function AppFrame({ shell, notifications, children }: { shell: ShellInfo; notifications: BellItem[]; children: React.ReactNode }) {
  const [collapsedRaw, setCollapsedRaw] = useLocalStorage(COLLAPSE_KEY);
  const collapsed = collapsedRaw === "1";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggle() {
    setCollapsedRaw(collapsed ? "0" : "1");
  }

  return (
    <ShellProvider value={shell}>
      <TooltipProvider delayDuration={200}>
        <div className="flex min-h-dvh">
          <Sidebar collapsed={collapsed} onToggle={toggle} />
          <div className="flex min-w-0 flex-1 flex-col">
            {shell.mode === "demo" && (
              <div className="flex items-center justify-center gap-2 border-b border-demo/20 bg-demo-soft px-4 py-2 text-center text-[12.5px] text-demo">
                <FlaskConical className="size-3.5 shrink-0" />
                <span>
                  <strong className="font-medium">Demo workspace.</strong> Everything here is sample data. Accounts are switched off until Supabase is configured.
                </span>
              </div>
            )}
            <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-canvas/80 px-4 backdrop-blur-xl sm:px-6">
              <button className="-ml-1 rounded-lg p-2 text-muted hover:bg-white/5 hover:text-ink lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
                <Menu className="size-5" />
              </button>
              <div className="lg:hidden">
                <Logo href="/app" compact />
              </div>
              <button
                onClick={() => setSearchOpen(true)}
                className="ml-auto flex h-9 items-center gap-2.5 rounded-lg border border-line bg-surface/70 px-3 text-[13px] text-subtle transition-colors hover:border-line-strong hover:text-muted sm:w-72 lg:ml-0 lg:w-80"
                aria-label="Search"
              >
                <Search className="size-4" />
                <span className="hidden sm:inline">Search FlightDesk…</span>
                <span className="ml-auto hidden items-center gap-1 sm:flex">
                  <Kbd>⌘</Kbd>
                  <Kbd>K</Kbd>
                </span>
              </button>
              <div className="flex items-center gap-1.5 lg:ml-auto">
                <span className="hidden max-w-48 truncate text-[12.5px] text-subtle md:inline">{shell.organisationName}</span>
                <NotificationBell items={notifications} />
                <UserMenu />
              </div>
            </header>
            <main id="main" className="flex-1">
              {children}
            </main>
          </div>
        </div>

        {/* Mobile navigation sheet */}
        <D.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <D.Portal>
            <D.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm lg:hidden" />
            <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col border-r border-line bg-surface shadow-pop outline-none data-[state=open]:animate-fade-up lg:hidden">
              <D.Title className="sr-only">Navigation</D.Title>
              <D.Description className="sr-only">FlightDesk application navigation</D.Description>
              <div className="flex h-14 items-center border-b border-line px-5">
                <Logo href="/app" />
              </div>
              <SidebarNav onNavigate={() => setMobileOpen(false)} />
            </D.Content>
          </D.Portal>
        </D.Root>

        <CommandMenu open={searchOpen} onOpenChange={setSearchOpen} />
      </TooltipProvider>
    </ShellProvider>
  );
}
