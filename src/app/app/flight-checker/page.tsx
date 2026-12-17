import type { Metadata } from "next";
import { Info } from "lucide-react";
import { ModulePreview } from "@/components/app/module-preview";
import { FormMessage } from "@/components/ui/form-message";

export const metadata: Metadata = { title: "Flight Checker" };

export default async function Page({ searchParams }: PageProps<"/app/flight-checker">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 120) : null;
  return (
    <ModulePreview href="/app/flight-checker">
      {q && (
        <FormMessage tone="info" className="mt-6">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Info className="size-3.5" /> No check was run for &ldquo;{q}&rdquo;.
          </span>{" "}
          Live flight checks are not yet operational, and we won&apos;t show a result we can&apos;t verify. Until then, check the NATS UK AIS and CAA sources directly before you fly.
        </FormMessage>
      )}
    </ModulePreview>
  );
}
