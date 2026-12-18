import { redirect } from "next/navigation";

/** Old address of the zones map; the page is now "Drone zones map". */
export default function AirspaceMapRedirect() {
  redirect("/app/drone-zones");
}
