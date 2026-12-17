import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ModulePreview } from "@/components/app/module-preview";
import { getWorkspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const ws = await getWorkspace();
  // Platform admins are granted only via the platform_admins table (service role).
  if (!ws.isPlatformAdmin) notFound();
  return <ModulePreview href="/app/admin" />;
}
