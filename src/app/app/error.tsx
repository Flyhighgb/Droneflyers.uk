"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <AlertTriangle className="size-7 text-caution" />
      <h1 className="mt-5 text-[20px] font-semibold">Something went wrong</h1>
      <p className="mt-2 text-[14px] text-muted">This page couldn&apos;t load. Your data is safe. Try again, and if it keeps happening, contact support{error.digest ? ` quoting ${error.digest}` : ""}.</p>
      <Button onClick={reset} variant="secondary" className="mt-6">
        <RotateCcw /> Try again
      </Button>
    </div>
  );
}
