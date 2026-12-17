"use client";

import Link from "next/link";
import { Copy, FilePlus2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useServerAction } from "@/components/app/confirm-dialog";
import type { DocumentKind } from "@/lib/supabase/types";
import { copyTemplate, createTemplate } from "../actions";

export function NewTemplateButton({ kinds }: { kinds: { value: DocumentKind; label: string }[] }) {
  const { pending, run } = useServerAction();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" disabled={pending}>
          <Plus /> New template
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Document type</DropdownMenuLabel>
        {kinds.map((k) => (
          <DropdownMenuItem key={k.value} onSelect={() => run(() => createTemplate(k.value))}>
            {k.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TemplateRowActions({ id, system }: { id: string; system: boolean }) {
  const { pending, run } = useServerAction();
  return (
    <>
      <Button asChild size="sm" variant="ghost">
        <Link href={`/app/documents/new?template=${id}`}>
          <FilePlus2 /> Use
        </Link>
      </Button>
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => copyTemplate(id))}>
        <Copy /> {system ? "Customise" : "Duplicate"}
      </Button>
    </>
  );
}

export function CopyTemplateButton({ id, label = "Customise a copy" }: { id: string; label?: string }) {
  const { pending, run } = useServerAction();
  return (
    <Button size="sm" disabled={pending} onClick={() => run(() => copyTemplate(id))}>
      <Copy /> {label}
    </Button>
  );
}
