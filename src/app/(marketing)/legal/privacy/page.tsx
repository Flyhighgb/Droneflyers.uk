import type { Metadata } from "next";
import { ProsePage } from "@/components/marketing/prose-page";
import { siteConfig } from "@/lib/env";

export const metadata: Metadata = { title: "Privacy notice", alternates: { canonical: "/legal/privacy" } };

export default function PrivacyPage() {
  return (
    <ProsePage title="Privacy notice" updated="17 December 2026" notice="Draft for legal review. This notice must be reviewed by a qualified adviser and completed with the operator's legal entity details before launch.">
      <p>This notice explains how DroneFlyers.uk collects and uses personal data when you use FlightDesk.</p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: your name, email address and password (stored as a secure hash by our authentication provider).</li>
        <li>Profile details you choose to add, such as your Flyer ID and Operator ID.</li>
        <li>Operational records you create: drones, batteries, maintenance, missions, flight logs, flight checks, customers, jobs and documents.</li>
        <li>Billing details handled by our payment provider. We do not store full card numbers.</li>
      </ul>
      <h2>How we use it</h2>
      <p>To provide the service, keep your account secure, send the notifications you choose, and meet our legal obligations.</p>
      <h2>Who processes it for us</h2>
      <ul>
        <li>Our hosting and database provider, which stores your account and records.</li>
        <li>Stripe, which processes payments for paid plans.</li>
        <li>Our email provider, which delivers account emails and the reminders you turn on.</li>
      </ul>
      <h2>Cookies and analytics</h2>
      <p>We use only the cookies needed to keep you signed in. On the public website we may count page visits with a privacy-friendly analytics tool that sets no cookies and does not build a profile of you.</p>
      <h2>Your rights</h2>
      <p>You can update your details and delete your account from Settings at any time. Under UK GDPR you can also request a copy of your data.</p>
      <h2>Contact</h2>
      <p>
        <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a>
      </p>
    </ProsePage>
  );
}
