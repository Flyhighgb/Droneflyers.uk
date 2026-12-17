"use client";

import Link from "next/link";
import { useState } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { deleteCustomer } from "./actions";

export function CustomerMenu({ id, name, jobs }: { id: string; name: string; jobs: number }) {
  const [del, setDel] = useState(false);
  return (
    <>
      <Button asChild variant="secondary" size="sm">
        <Link href={`/app/customers/${id}/edit`}>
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
            <Trash2 /> Delete customer
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ConfirmDialog
        open={del}
        onOpenChange={setDel}
        title={`Delete ${name}?`}
        description={jobs ? `Their contact details are deleted. Their ${jobs} job${jobs === 1 ? "" : "s"} are kept, without a customer.` : "Their contact details are permanently deleted."}
        confirmLabel="Delete customer"
        onConfirm={() => deleteCustomer(id)}
      />
    </>
  );
}
