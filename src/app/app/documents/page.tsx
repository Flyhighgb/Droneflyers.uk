import type { Metadata } from "next";
import { ModulePreview } from "@/components/app/module-preview";

export const metadata: Metadata = { title: "Documents" };

export default function Page() {
  return <ModulePreview href="/app/documents" />;
}
