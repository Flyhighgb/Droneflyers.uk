import { CircleDashed, FlaskConical, Radio } from "lucide-react";
import { Badge } from "./badge";

/**
 * Every data-bearing surface says where its data comes from.
 *  live      – verified, connected source
 *  demo      – sample data for illustration only
 *  offline   – integration not configured yet
 */
export function DataBadge({ mode, label }: { mode: "live" | "demo" | "offline"; label?: string }) {
  if (mode === "live")
    return (
      <Badge tone="ok">
        <Radio /> {label ?? "Live"}
      </Badge>
    );
  if (mode === "demo")
    return (
      <Badge tone="demo">
        <FlaskConical /> {label ?? "Sample data"}
      </Badge>
    );
  return (
    <Badge tone="neutral">
      <CircleDashed /> {label ?? "Not connected"}
    </Badge>
  );
}
