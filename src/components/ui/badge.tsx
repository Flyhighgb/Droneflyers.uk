import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium leading-4 whitespace-nowrap [&_svg]:size-3",
  {
    variants: {
      tone: {
        neutral: "border-line-strong bg-white/[0.03] text-ink-2",
        brand: "border-brand/30 bg-brand-soft text-[#8fb3ff]",
        cyan: "border-cyan/25 bg-cyan-soft text-cyan",
        ok: "border-ok/25 bg-ok-soft text-ok",
        caution: "border-caution/25 bg-caution-soft text-caution",
        danger: "border-danger/25 bg-danger-soft text-danger",
        demo: "border-demo/30 bg-demo-soft text-demo",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({ className, tone, ...props }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
