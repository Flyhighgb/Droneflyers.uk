import Link from "next/link";
import { FormMessage } from "@/components/ui/form-message";

export function AuthUnavailable() {
  return (
    <FormMessage tone="info" className="mb-6">
      Accounts aren&apos;t switched on in this environment yet (Supabase is not configured).{" "}
      <Link href="/app" className="font-medium underline underline-offset-2">
        Open the demo workspace
      </Link>{" "}
      to look around with sample data.
    </FormMessage>
  );
}
