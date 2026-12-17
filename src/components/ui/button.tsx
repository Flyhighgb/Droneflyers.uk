import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-brand text-white shadow-[0_1px_0_0_rgb(255_255_255/0.18)_inset,0_1px_2px_rgb(0_0_0/0.4),0_4px_16px_-4px_rgb(61_124_255/0.55)] hover:bg-brand-strong",
        secondary: "border border-line-strong bg-surface-2 text-ink hover:bg-surface-3 hover:border-line-strong",
        ghost: "text-ink-2 hover:bg-white/[0.05] hover:text-ink",
        outline: "border border-line-strong text-ink hover:bg-white/[0.04]",
        danger: "bg-danger/90 text-white hover:bg-danger",
        "danger-outline": "border border-danger/40 text-danger hover:bg-danger-soft",
        light: "bg-white text-paper-ink hover:bg-white/90 shadow-[0_1px_2px_rgb(0_0_0/0.3)]",
        link: "h-auto px-0 text-brand hover:text-cyan underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-[13px]",
        md: "h-9 px-4",
        lg: "h-11 px-5 text-[15px]",
        icon: "size-9",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild, ...props }: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
