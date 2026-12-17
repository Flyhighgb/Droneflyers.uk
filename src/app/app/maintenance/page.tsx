import type { Metadata } from "next";
import { ModulePreview } from "@/components/app/module-preview";

export const metadata: Metadata = { title: "Maintenance" };

export default function Page() {
  return <ModulePreview href="/app/maintenance" />;
}
