import { AlertCircle, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function FormMessage({ tone, children, className }: { tone: "error" | "success" | "info" | "warning"; children: React.ReactNode; className?: string }) {
  const Icon = tone === "error" ? AlertCircle : tone === "success" ? CheckCircle2 : tone === "warning" ? AlertTriangle : Info;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] leading-relaxed",
        tone === "error" && "border-danger/25 bg-danger-soft text-[#fca5a5]",
        tone === "success" && "border-ok/25 bg-ok-soft text-[#6ee7b7]",
        tone === "info" && "border-brand/25 bg-brand-soft text-[#a9c3ff]",
        tone === "warning" && "border-caution/25 bg-caution-soft text-caution",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
