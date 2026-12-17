"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, MoreHorizontal, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog, useServerAction } from "@/components/app/confirm-dialog";
import { completeMaintenance, deleteMaintenance, reopenMaintenance } from "./actions";

export function CompleteMaintenanceButton({ id, today, repeats, size = "sm" }: { id: string; today: string; repeats: boolean; size?: "sm" | "md" }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(today);
  const { pending, run } = useServerAction();
  const router = useRouter();
  return (
    <>
      <Button size={size} onClick={() => setOpen(true)}>
        <CheckCircle2 /> Mark as done
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Mark as done" description={repeats ? "The next occurrence will be scheduled from this date." : undefined}>
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const r = await completeMaintenance(id, date);
                if (r.ok) {
                  toast.success(r.nextId ? "Done. Next one scheduled." : "Marked as done");
                  setOpen(false);
                  if (r.nextId) router.push(`/app/maintenance/${r.nextId}`);
                }
                return r.error ? { error: r.error } : undefined;
              });
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`done-${id}`}>Date done</Label>
              <Input id={`done-${id}`} type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button type="button" variant="ghost">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={pending || !date}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MaintenanceMenu({ id, title, completed }: { id: string; title: string; completed: boolean }) {
  const { pending, run } = useServerAction();
  const [del, setDel] = useState(false);
  return (
    <>
      <Button asChild variant="secondary" size="sm">
        <Link href={`/app/maintenance/${id}/edit`}>
          <Pencil /> Edit
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon-sm" aria-label="More actions" disabled={pending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {completed && (
            <>
              <DropdownMenuItem onSelect={() => run(() => reopenMaintenance(id), "Entry reopened")}>
                <RotateCcw /> Reopen
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem className="text-danger data-[highlighted]:text-danger [&_svg]:!text-danger" onSelect={() => setDel(true)}>
            <Trash2 /> Delete entry
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog open={del} onOpenChange={setDel} title={`Delete “${title}”?`} description="This maintenance entry is permanently deleted." confirmLabel="Delete entry" onConfirm={() => deleteMaintenance(id)} />
    </>
  );
}
