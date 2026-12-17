"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, CalendarCheck, CheckCircle2, FilePen, Loader2, MapPinned, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { checkMission, completeMission, deleteMission, setMissionStatus, toggleChecklistItem } from "./actions";
import type { ChecklistItem } from "@/lib/missions";
import type { MissionStatus } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

export function Checklist({ missionId, items, readOnly }: { missionId: string; items: ChecklistItem[]; readOnly: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(items, (state, { id, done }: { id: string; done: boolean }) => state.map((i) => (i.id === id ? { ...i, done } : i)));
  const [, start] = useTransition();
  const done = optimistic.filter((i) => i.done).length;
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3" aria-hidden>
          <div className="h-full rounded-full bg-ok transition-[width]" style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} />
        </div>
        <span className="text-[12.5px] tabular-nums text-muted">
          {done} of {items.length} done
        </span>
      </div>
      <ul className="space-y-1">
        {optimistic.map((i) => (
          <li key={i.id}>
            <label className={cn("flex items-start gap-3 rounded-lg px-2 py-2 text-[13.5px]", !readOnly && "cursor-pointer hover:bg-white/[0.03]")}>
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[#3d7cff]"
                checked={i.done}
                disabled={readOnly}
                onChange={(e) => {
                  const next = e.target.checked;
                  start(async () => {
                    setOptimistic({ id: i.id, done: next });
                    const r = await toggleChecklistItem(missionId, i.id, next);
                    if (r.error) toast.error(r.error);
                  });
                }}
              />
              <span className={cn(i.done ? "text-muted line-through decoration-white/25" : "text-ink-2")}>{i.text}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RunCheckButton({ missionId, disabledReason, variant = "primary" }: { missionId: string; disabledReason?: string | null; variant?: "primary" | "secondary" }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      size="sm"
      variant={variant}
      disabled={pending || !!disabledReason}
      title={disabledReason ?? undefined}
      onClick={() =>
        start(async () => {
          const r = await checkMission(missionId);
          if (r.error) toast.error(r.error);
          else {
            toast.success("Flight check recorded");
            router.refresh();
          }
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <MapPinned />} {pending ? "Checking…" : "Run flight check"}
    </Button>
  );
}

export function CompleteButton({ missionId }: { missionId: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="sm"
      variant="secondary"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await completeMission(missionId);
          if (r?.error) toast.error(r.error);
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Complete and log flight
    </Button>
  );
}

export function MissionMenu({ id, name, status }: { id: string; name: string; status: MissionStatus }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();
  const change = (next: "planned" | "draft" | "cancelled", msg: string) =>
    start(async () => {
      const r = await setMissionStatus(id, next);
      if (r.error) toast.error(r.error);
      else {
        toast.success(msg);
        router.refresh();
      }
    });
  return (
    <>
      <Button asChild variant="secondary" size="sm">
        <Link href={`/app/missions/${id}/edit`}>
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
          {status !== "planned" && status !== "completed" && (
            <DropdownMenuItem onSelect={() => change("planned", "Mission planned")}>
              <CalendarCheck /> Mark as planned
            </DropdownMenuItem>
          )}
          {status === "planned" && (
            <DropdownMenuItem onSelect={() => change("draft", "Moved to drafts")}>
              <FilePen /> Move to drafts
            </DropdownMenuItem>
          )}
          {status !== "cancelled" && status !== "completed" && (
            <DropdownMenuItem onSelect={() => change("cancelled", "Mission cancelled")}>
              <Ban /> Cancel mission
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-danger data-[highlighted]:text-danger [&_svg]:!text-danger" onSelect={() => setConfirm(true)}>
            <Trash2 /> Delete mission
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent title={`Delete ${name}?`} description="The mission and its checklist are deleted. Flight checks and logbook entries made from it are kept.">
          <div className="flex justify-end gap-2 p-5">
            <DialogClose asChild>
              <Button variant="ghost">Cancel</Button>
            </DialogClose>
            <Button
              variant="danger"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const r = await deleteMission(id);
                  if (r?.error) toast.error(r.error);
                })
              }
            >
              Delete mission
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
