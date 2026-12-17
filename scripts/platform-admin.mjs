#!/usr/bin/env node
/**
 * Grants or removes platform admin access (the /app/admin panel).
 * Uses the server-only secret key, so it can't be done from the browser.
 *
 *   npm run admin -- grant you@example.com
 *   npm run admin -- revoke you@example.com
 *   npm run admin -- list
 */
import { createClient } from "@supabase/supabase-js";

const [cmd, email] = process.argv.slice(2);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (use --env-file=.env.local).");
  process.exit(2);
}
const db = createClient(url, key, { auth: { persistSession: false } });

if (cmd === "list") {
  const { data, error } = await db.rpc("admin_users", { search: null, max_rows: 500 });
  if (error) throw error;
  for (const u of data.filter((u) => u.is_admin)) console.log(u.email);
  process.exit(0);
}
if (!["grant", "revoke"].includes(cmd) || !email) {
  console.error("Usage: platform-admin.mjs grant|revoke <email> | list");
  process.exit(2);
}
const { data: users, error } = await db.rpc("admin_users", { search: email, max_rows: 50 });
if (error) throw error;
const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
if (!user) {
  console.error(`No account with the email ${email}. They need to sign up first.`);
  process.exit(1);
}
const res = cmd === "grant" ? await db.from("platform_admins").upsert({ user_id: user.id }) : await db.from("platform_admins").delete().eq("user_id", user.id);
if (res.error) throw res.error;
await db.from("audit_logs").insert({ actor_id: null, action: cmd === "grant" ? "admin_grant_platform_admin" : "admin_revoke_platform_admin", table_name: "platform_admins", record_id: user.id });
console.log(`${cmd === "grant" ? "Granted" : "Removed"} platform admin for ${user.email}.`);
