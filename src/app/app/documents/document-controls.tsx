"use client";

import { useState } from "react";
import { Archive, ArchiveRestore, FilePen, MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog, useServerAction } from "@/components/app/confirm-dialog";
import type { DocumentStatus } from "@/lib/supabase/types";
import { deleteDocument, setDocumentStatus } from "./actions";

export function DocumentMenu({ id, title, status, isFile }: { id: string; title: string; status: DocumentStatus; isFile: boolean }) {
  const { pending, run } = useServerAction();
  const [del, setDel] = useState(false);
  return (
    <>
      {!isFile && status === "final" && (
        <Button variant="secondary" size="sm" disabled={pending} onClick={() => run(() => setDocumentStatus(id, "draft"), "Reopened as a draft")}>
          <FilePen /> Reopen to edit
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" size="icon-sm" aria-label="More actions" disabled={pending}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          {status === "archived" ? (
            <DropdownMenuItem onSelect={() => run(() => setDocumentStatus(id, isFile ? "final" : "draft"), "Restored")}>
              <ArchiveRestore /> Restore
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onSelect={() => run(() => setDocumentStatus(id, "archived"), "Archived")}>
              <Archive /> Archive
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-danger data-[highlighted]:text-danger [&_svg]:!text-danger" onSelect={() => setDel(true)}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`Delete ${title}?`}
        description={isFile ? "The file is permanently deleted from storage." : "The document and its answers are permanently deleted. Archive it instead to keep a record."}
        confirmLabel="Delete"
        onConfirm={() => deleteDocument(id)}
      />
    </>
  );
}
