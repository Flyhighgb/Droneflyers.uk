"use client";

import * as React from "react";
import { Popover as P } from "radix-ui";
import { cn } from "@/lib/utils";

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverClose = P.Close;

export function PopoverContent({ className, sideOffset = 8, align = "end", ...props }: React.ComponentProps<typeof P.Content>) {
  return (
    <P.Portal>
      <P.Content
        sideOffset={sideOffset}
        align={align}
        className={cn(
          "z-50 w-80 rounded-xl border border-line-strong bg-elevated/95 text-sm shadow-pop outline-none backdrop-blur-xl data-[state=open]:animate-fade-up",
          className,
        )}
        {...props}
      />
    </P.Portal>
  );
}
