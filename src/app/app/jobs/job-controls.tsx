"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog, useServerAction } from "@/components/app/confirm-dialog";
import { JOB_STATUSES, jobStatusMeta } from "@/lib/business";
import type { JobStatus } from "@/lib/supabase/types";
import { deleteJob, setJobStatus } from "./actions";

export function JobStatusControl({ id, status }: { id: string; status: JobStatus }) {
  const { pending, run } = useServerAction();
  const current = jobStatusMeta(status);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm" disabled={pending} aria-label={`Status: ${current.label}. Change status`}>
          <Badge tone={current.tone}>{current.label}</Badge>
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {JOB_STATUSES.filter((s) => s.value !== status).map((s) => (
          <DropdownMenuItem key={s.value} onSelect={() => run(() => setJobStatus(id, s.value), `Job marked ${s.label.toLowerCase()}`)}>
            {s.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function JobMenu({ id, title, files }: { id: string; title: string; files: number }) {
  const [del, setDel] = useState(false);
  return (
    <>
      <Button asChild variant="secondary" size="sm">
        <Link href={`/app/jobs/${id}/edit`}>
          <Pencil /> Edit
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon-sm" aria-label="More actions">
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem className="text-danger data-[highlighted]:text-danger [&_svg]:!text-danger" onSelect={() => setDel(true)}>
            <Trash2 /> Delete job
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`Delete ${title}?`}
        description={`The job is deleted${files ? `, with its ${files} uploaded deliverable${files === 1 ? "" : "s"}` : ""}. Missions and written documents linked to it are kept, unlinked.`}
        confirmLabel="Delete job"
        onConfirm={() => deleteJob(id)}
      />
    </>
  );
}
