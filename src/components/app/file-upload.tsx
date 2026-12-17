"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, FileUp, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { createClient } from "@/lib/supabase/client";
import { MAX_UPLOAD, UPLOAD_TYPES, fileSize } from "@/lib/business";
import { deleteUpload, prepareUpload, recordUpload, type UploadLink } from "@/app/app/documents/actions";

const ACCEPT = Object.keys(UPLOAD_TYPES).join(",");

export function FileUpload({ link, label = "Upload files" }: { link: UploadLink; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      if (!UPLOAD_TYPES[file.type]) {
        toast.error(`${file.name}: that file type isn't supported.`);
        continue;
      }
      if (file.size > MAX_UPLOAD) {
        toast.error(`${file.name} is larger than 50 MB.`);
        continue;
      }
      setBusy(file.name);
      const prep = await prepareUpload(link, file.type, file.size);
      if (prep.error || !prep.path) {
        toast.error(prep.error ?? "Upload failed.");
        continue;
      }
      const { error } = await createClient().storage.from("documents").upload(prep.path, file, { contentType: file.type, upsert: false });
      if (error) {
        toast.error(`${file.name} couldn't be uploaded.`);
        continue;
      }
      const r = await recordUpload(link, { path: prep.path, name: file.name.slice(0, 160), type: file.type, size: file.size });
      if (r.error) toast.error(r.error);
      else toast.success(`${file.name} uploaded`);
    }
    setBusy(null);
    router.refresh();
    if (input.current) input.current.value = "";
  }

  return (
    <>
      <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only"  onChange={(e) => upload(e.target.files)} />
      <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="animate-spin" /> : <FileUp />} {busy ? "Uploading…" : label}
      </Button>
    </>
  );
}

export function FileRow({ id, name, size, created, canDelete }: { id: string; name: string; size: number | null; created: string; canDelete: boolean }) {
  const [del, setDel] = useState(false);
  return (
    <li className="flex items-center gap-3 py-2.5 text-[13.5px]">
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name}</span>
        <span className="text-[12px] text-subtle">
          {fileSize(size)} · {created}
        </span>
      </span>
      <Button asChild size="icon-sm" variant="ghost" aria-label={`Download ${name}`}>
        <a href={`/app/documents/${id}/file`}>
          <Download />
        </a>
      </Button>
      {canDelete && (
        <>
          <Button size="icon-sm" variant="ghost" aria-label={`Delete ${name}`} onClick={() => setDel(true)}>
            <Trash2 />
          </Button>
          <ConfirmDialog open={del} onOpenChange={setDel} title={`Delete ${name}?`} description="The file is permanently deleted from storage." confirmLabel="Delete file" onConfirm={() => deleteUpload(id)} />
        </>
      )}
    </li>
  );
}
