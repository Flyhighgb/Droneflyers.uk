"use client";

import * as React from "react";
import { Tooltip as T } from "radix-ui";

export const TooltipProvider = T.Provider;

export function Tooltip({ content, children, side = "right" }: { content: React.ReactNode; children: React.ReactNode; side?: "top" | "right" | "bottom" | "left" }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={8}
          className="z-50 rounded-md border border-line-strong bg-elevated px-2 py-1 text-xs text-ink shadow-pop data-[state=delayed-open]:animate-fade-up"
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
