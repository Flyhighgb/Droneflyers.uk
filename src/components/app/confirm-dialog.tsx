"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";

type ActionResult = { ok?: boolean; error?: string } | void | undefined;

/** Run a server action from a client control: toast on error or success, then refresh. */
export function useServerAction() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const run = (fn: () => Promise<ActionResult>, success?: string, after?: () => void) =>
    start(async () => {
      const r = await fn();
      if (r && r.error) toast.error(r.error);
      else {
        if (success) toast.success(success);
        after?.();
        router.refresh();
      }
    });
  return { pending, run };
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<ActionResult>;
}) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        <div className="flex justify-end gap-2 p-5">
          <DialogClose asChild>
            <Button variant="ghost">Cancel</Button>
          </DialogClose>
          <Button
            variant="danger"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await onConfirm();
                if (r && r.error) toast.error(r.error);
                else {
                  // Actions that redirect never get here; the rest close and refresh.
                  onOpenChange(false);
                  router.refresh();
                }
              })
            }
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function useDialog() {
  const [open, setOpen] = useState(false);
  return { open, setOpen };
}
