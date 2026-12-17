import type { Metadata } from "next";
import { CheckCircle2 } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { MapIllustration } from "@/components/marketing/map-illustration";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.05fr]">
      <div className="relative flex flex-col px-5 py-6 sm:px-10">
        <div className="absolute inset-0 -z-10 bg-hero-glow opacity-60" aria-hidden />
        <Logo />
        <main className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-[400px] animate-fade-up">{children}</div>
        </main>
        <p className="text-center text-[12px] text-subtle">FlightDesk does not grant permission to fly. Always check official sources.</p>
      </div>
      <aside className="relative hidden overflow-hidden border-l border-line bg-surface lg:block" aria-hidden>
        <div className="absolute inset-0 opacity-90">
          <MapIllustration />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/40 to-transparent" />
        <div className="absolute inset-x-10 bottom-12">
          <p className="max-w-md text-[26px] font-semibold leading-tight tracking-[-0.02em]">Plan smarter. Fly safer. Work professionally.</p>
          <ul className="mt-6 space-y-2.5 text-[14px] text-ink-2">
            {["Airspace and weather in one briefing", "A logbook that totals itself", "Drones, batteries and maintenance in one place"].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <CheckCircle2 className="size-4 text-cyan" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
