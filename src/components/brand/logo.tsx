import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-7", className)} aria-hidden="true">
      <defs>
        <linearGradient id="fd-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f8cff" />
          <stop offset="1" stopColor="#22c3e6" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="8.5" fill="url(#fd-mark)" />
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="none" stroke="white" strokeOpacity="0.25" />
      {/* Four rotor arcs around a heading chevron */}
      <g fill="none" stroke="white" strokeWidth="1.6" strokeLinecap="round" opacity="0.55">
        <path d="M8.2 11.2a3.2 3.2 0 0 1 3-3" />
        <path d="M20.8 8.2a3.2 3.2 0 0 1 3 3" />
        <path d="M23.8 20.8a3.2 3.2 0 0 1-3 3" />
        <path d="M11.2 23.8a3.2 3.2 0 0 1-3-3" />
      </g>
      <path d="M16 9.5 21.5 21l-5.5-2.6L10.5 21Z" fill="white" />
    </svg>
  );
}

export function Logo({ href = "/", className, compact }: { href?: string; className?: string; compact?: boolean }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-md", className)} aria-label="DroneFlyers FlightDesk home">
      <LogoMark />
      {!compact && (
        <span className="flex items-baseline gap-1.5 text-[15px] font-semibold tracking-tight text-ink">
          FlightDesk
          <span className="hidden text-[12px] font-medium text-muted sm:inline">by DroneFlyers</span>
        </span>
      )}
    </Link>
  );
}
