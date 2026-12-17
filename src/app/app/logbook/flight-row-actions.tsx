"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { deleteFlight } from "./actions";

export function FlightRowActions({ id, label }: { id: string; label: string }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${label}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem asChild>
            <Link href={`/app/logbook/${id}/edit`}>
              <Pencil /> Edit
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem className="text-danger data-[highlighted]:text-danger [&_svg]:!text-danger" onSelect={() => setConfirm(true)}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent title="Delete this flight?" description={`${label}. This permanently removes the logbook entry.`}>
          <div className="flex justify-end gap-2 p-5">
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteFlight(id);
                  if (res.ok) {
                    toast.success("Flight deleted");
                    setConfirm(false);
                    router.refresh();
                  } else toast.error(res.error ?? "Something went wrong.");
                })
              }
            >
              Delete flight
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
