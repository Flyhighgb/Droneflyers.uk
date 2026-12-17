import type { Metadata } from "next";
import { ProsePage } from "@/components/marketing/prose-page";

export const metadata: Metadata = { title: "Terms of service", alternates: { canonical: "/legal/terms" } };

export default function TermsPage() {
  return (
    <ProsePage title="Terms of service" updated="17 December 2026" notice="Draft for legal review. These terms must be reviewed by a qualified adviser before launch.">
      <h2>The service</h2>
      <p>FlightDesk provides tools to help drone pilots find information, plan flights and keep records. It does not grant permission to fly and does not replace official sources, your own checks, or your approved operating procedures.</p>
      <h2>Your responsibilities</h2>
      <p>You remain responsible for complying with UK aviation law, obtaining any permissions you need, including from landowners, and checking official UK AIS and CAA sources before every flight.</p>
      <h2>Data accuracy</h2>
      <p>We show the source and retrieval time of the data we display. Third-party data can be incomplete or out of date, and demonstration data is labelled as such.</p>
      <h2>Subscriptions</h2>
      <p>Paid plans renew automatically until cancelled. You can cancel at any time and keep access until the end of the paid period.</p>
    </ProsePage>
  );
}
