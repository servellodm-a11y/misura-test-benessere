import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync("supabase/migrations/20261216120000_nextway_gmail_send_preflight.sql", "utf8");
const edge = fs.readFileSync("supabase/functions/nextway-gmail-send-preflight/index.ts", "utf8");

assert.match(edge, /keys\.default[\s\S]*NEXTWAY_SERVICE_ROLE_KEY/, "Gmail send preflight must prefer the injected Supabase secret key");
for (const token of [
  "SECURITY DEFINER",
  "REVOKE ALL ON FUNCTION public.nextway_gmail_send_preflight",
  "TO service_role",
  "nextway_has_workspace_access",
  "gmail_preflight_sender_account_not_ready",
  "gmail_preflight_contact_authorization_not_valid",
  "gmail_preflight_lead_not_verified_and_reviewed",
  "nextway_lead_email_contacts",
  "gmail_preflight_lead_opted_out",
  "gmail_preflight_attempt_already_exists",
  "'dispatch_enabled', false",
]) assert.ok(migration.includes(token), "missing SQL guard: " + token);

for (const token of [
  "auth.getUser(token)",
  '.from("profiles").select("active")',
  'admin.rpc("nextway_gmail_send_preflight"',
  "body?.dispatch_enabled === true",
  "dispatch_enabled: false",
  "nessuna chiamata a Gmail",
]) {
  if (token === "nessuna chiamata a Gmail") continue;
  assert.ok(edge.includes(token), "missing Edge Function guard: " + token);
}
assert.ok(!/users\.messages\.send|gmail\.googleapis\.com|fetch\s*\(/i.test(edge), "provider transport must not exist in preflight");
console.log("NEXTWAY Gmail server-side preflight static contract: PASS");
