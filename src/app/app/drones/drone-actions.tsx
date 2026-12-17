"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, ArchiveRestore, MoreHorizontal, Pencil, Trash2, Wrench } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { useState } from "react";
import { deleteDrone, setDroneStatus } from "./actions";
import type { DroneStatus } from "@/lib/supabase/types";

export function DroneActions({ id, status, name, flights, disabled }: { id: string; status: DroneStatus; name: string; flights: number; disabled?: boolean }) {
  const [pending, start] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const router = useRouter();

  function change(next: DroneStatus, msg: string) {
    start(async () => {
      const res = await setDroneStatus(id, next);
      if (res.ok) {
        toast.success(msg);
        router.refresh();
      } else toast.error(res.error ?? "Something went wrong.");
    });
  }

  return (
    <>
      <Button asChild variant="secondary" size="sm" disabled={disabled}>
        <Link href={`/app/drones/${id}/edit`} aria-disabled={disabled}>
          <Pencil /> Edit
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon-sm" aria-label="More actions" disabled={disabled || pending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {status === "archived" ? (
            <DropdownMenuItem onSelect={() => change("active", "Aircraft restored")}>
              <ArchiveRestore /> Restore
            </DropdownMenuItem>
          ) : (
            <>
              {status === "active" ? (
                <DropdownMenuItem onSelect={() => change("maintenance", "Marked as in maintenance")}>
                  <Wrench /> Mark as in maintenance
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onSelect={() => change("active", "Marked as active")}>
                  <Wrench /> Mark as active
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => change("archived", "Aircraft archived. Its history is kept.")}>
                <Archive /> Archive
              </DropdownMenuItem>
            </>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-danger data-[highlighted]:text-danger [&_svg]:!text-danger" onSelect={() => setConfirmDelete(true)}>
            <Trash2 /> Delete permanently
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent title={`Delete ${name}?`} description="This permanently deletes the aircraft record and its photo. It can't be undone.">
          <div className="space-y-4 p-5">
            <p className="text-[13.5px] text-muted">
              {flights > 0
                ? `Its ${flights} logbook ${flights === 1 ? "entry stays" : "entries stay"} in your logbook without an aircraft. To keep everything linked, archive it instead.`
                : "There are no logbook entries for this aircraft."}
            </p>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button
                variant="danger"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await deleteDrone(id);
                    if (res && !res.ok) toast.error(res.error ?? "Something went wrong.");
                  })
                }
              >
                Delete permanently
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
