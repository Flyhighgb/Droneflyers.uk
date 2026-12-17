import Link from "next/link";
import { Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function FeatureLocked({ title, plan, children }: { title: string; plan: string; children: React.ReactNode }) {
  return (
    <Card className="mt-6 flex flex-col items-center px-6 py-12 text-center">
      <div className="flex size-11 items-center justify-center rounded-xl border border-line-strong bg-surface-3 text-[#8fb3ff]">
        <Lock className="size-5" />
      </div>
      <p className="mt-4 text-[15px] font-semibold">
        {title} is part of {plan}
      </p>
      <div className="mt-2 max-w-md text-[13.5px] leading-relaxed text-muted">{children}</div>
      <div className="mt-5 flex gap-2">
        <Button asChild size="sm">
          <Link href="/pricing">See plans</Link>
        </Button>
        <Button asChild size="sm" variant="secondary">
          <Link href="/app?sample=1">Preview with sample data</Link>
        </Button>
      </div>
    </Card>
  );
}
