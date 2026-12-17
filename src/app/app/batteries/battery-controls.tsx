"use client";

import Link from "next/link";
import { useState } from "react";
import { Archive, MoreHorizontal, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog, useServerAction } from "@/components/app/confirm-dialog";
import { deleteBattery, recordCycles, restoreBattery, retireBattery } from "./actions";

export function CycleControl({ id, cycles }: { id: string; cycles: number }) {
  const { pending, run } = useServerAction();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(cycles));
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => recordCycles(id, "add", 1), "Cycle recorded")}>
        <Plus /> Add 1 cycle
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => setOpen(true)}>
        Set count
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Set charge cycles" description="Enter the count shown in your aircraft's app, or your own tally.">
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => recordCycles(id, "set", Number(value)), "Cycle count updated", () => setOpen(false));
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cycles">Charge cycles</Label>
              <Input id="cycles" type="number" inputMode="numeric" min={0} value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="ghost" type="button">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={pending || value === "" || !Number.isInteger(Number(value)) || Number(value) < 0}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function BatteryMenu({
  id,
  label,
  retired,
  others,
  today,
  canLogMaintenance,
}: {
  id: string;
  label: string;
  retired: boolean;
  others: { id: string; label: string }[];
  today: string;
  canLogMaintenance: boolean;
}) {
  const { pending, run } = useServerAction();
  const [retire, setRetire] = useState(false);
  const [del, setDel] = useState(false);
  const [date, setDate] = useState(today);
  const [replacement, setReplacement] = useState("");
  const [log, setLog] = useState(canLogMaintenance);
  return (
    <>
      {!retired && (
        <Button asChild variant="secondary" size="sm">
          <Link href={`/app/batteries/${id}/edit`}>
            <Pencil /> Edit
          </Link>
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon-sm" aria-label="More actions" disabled={pending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {retired ? (
            <DropdownMenuItem onSelect={() => run(() => restoreBattery(id), "Battery back in service")}>
              <RotateCcw /> Return to service
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => setRetire(true)}>
              <Archive /> Retire or replace
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-danger data-[highlighted]:text-danger [&_svg]:!text-danger" onSelect={() => setDel(true)}>
            <Trash2 /> Delete battery
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={retire} onOpenChange={setRetire}>
        <DialogContent title={`Retire ${label}`} description="Retired batteries keep their history and drop out of reminders.">
          <form
            className="space-y-4 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => retireBattery(id, { retired_at: date, replaced_by: replacement, log }), "Battery retired", () => setRetire(false));
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="retired_at">Retired on</Label>
              <Input id="retired_at" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="replaced_by">Replaced by</Label>
              <NativeSelect id="replaced_by" value={replacement} onChange={(e) => setReplacement(e.target.value)}>
                <option value="">No replacement recorded</option>
                {others.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </NativeSelect>
              {others.length === 0 && <p className="text-[12.5px] text-subtle">Add the new battery first to link it as the replacement.</p>}
            </div>
            {canLogMaintenance && (
              <label className="flex items-center gap-2.5 text-[13.5px]">
                <input type="checkbox" className="size-4 accent-[#3d7cff]" checked={log} onChange={(e) => setLog(e.target.checked)} />
                Add a battery replacement entry to the maintenance log
              </label>
            )}
            <div className="flex justify-end gap-2">
              <DialogClose asChild>
                <Button variant="ghost" type="button">
                  Cancel
                </Button>
              </DialogClose>
              <Button type="submit" disabled={pending || !date}>
                Retire battery
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`Delete ${label}?`}
        description="The battery record is deleted. Maintenance entries that mention it are kept. To keep its history, retire it instead."
        confirmLabel="Delete battery"
        onConfirm={() => deleteBattery(id)}
      />
    </>
  );
}
