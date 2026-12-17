import Link from "next/link";
import { cn } from "@/lib/utils";

export function ViewTabs({ label, tabs, className }: { label: string; tabs: { href: string; label: string; on: boolean; count?: number }[]; className?: string }) {
  return (
    <nav className={cn("mt-6 flex gap-1 overflow-x-auto border-b border-line text-[13.5px]", className)} aria-label={label}>
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.on ? "page" : undefined}
          className={cn("-mb-px shrink-0 border-b-2 px-3 py-2", t.on ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink")}
        >
          {t.label}
          {t.count != null && <span className="ml-1.5 text-[12px] tabular-nums text-subtle">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function StatTile({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: React.ReactNode; tone?: "caution" | "danger" }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-card">
      <p className="text-[12px] text-muted">{label}</p>
      <p className={cn("mt-1.5 text-[22px] font-semibold tabular-nums", tone === "caution" && "text-caution", tone === "danger" && "text-danger")}>{value}</p>
      {hint && <p className="mt-0.5 text-[12px] text-subtle">{hint}</p>}
    </div>
  );
}

export function DetailRow({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2.5 text-[13.5px]">
      <dt className="shrink-0 text-muted">{k}</dt>
      <dd className="min-w-0 break-words text-right text-ink-2">{v ?? <span className="text-subtle">Not set</span>}</dd>
    </div>
  );
}
