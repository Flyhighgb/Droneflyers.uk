import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="absolute inset-0 -z-10 bg-hero-glow" aria-hidden />
      <Compass className="size-8 text-[#8fb3ff]" strokeWidth={1.5} />
      <h1 className="mt-6 text-[28px] font-semibold tracking-tight">Off the flight plan</h1>
      <p className="mt-2 max-w-sm text-[14.5px] text-muted">We couldn&apos;t find that page. It may have moved, or the link may be wrong.</p>
      <div className="mt-8 flex gap-3">
        <Button asChild>
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/app">Open FlightDesk</Link>
        </Button>
      </div>
    </div>
  );
}
