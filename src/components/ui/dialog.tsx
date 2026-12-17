"use client";

import * as React from "react";
import { Dialog as D } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = D.Root;
export const DialogTrigger = D.Trigger;
export const DialogClose = D.Close;

export function DialogContent({
  className,
  children,
  title,
  description,
  hideClose,
  ...props
}: React.ComponentProps<typeof D.Content> & { title: string; description?: string; hideClose?: boolean }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm data-[state=open]:animate-fade-up" />
      <D.Content
        className={cn(
          "fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-2xl border border-line-strong bg-surface-2 shadow-pop outline-none data-[state=open]:animate-fade-up",
          className,
        )}
        {...props}
      >
        <D.Title className={cn(hideClose ? "sr-only" : "px-5 pt-5 text-base font-semibold")}>{title}</D.Title>
        {description ? (
          <D.Description className={cn(hideClose ? "sr-only" : "px-5 pt-1 text-[13px] text-muted")}>{description}</D.Description>
        ) : (
          <D.Description className="sr-only">{title}</D.Description>
        )}
        {children}
        {!hideClose && (
          <D.Close className="absolute right-3.5 top-3.5 rounded-md p-1.5 text-muted hover:bg-white/5 hover:text-ink" aria-label="Close">
            <X className="size-4" />
          </D.Close>
        )}
      </D.Content>
    </D.Portal>
  );
}
