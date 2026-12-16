import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync("supabase/migrations/20261216130000_nextway_gmail_atomic_claim_oauth.sql", "utf8");
const postgres = fs.readFileSync("scripts/test-nextway-gmail-atomic-claim.sql", "utf8");
const oauthStart = fs.readFileSync("supabase/functions/nextway-gmail-oauth-start/index.ts", "utf8");
const oauthCallback = fs.readFileSync("supabase/functions/nextway-gmail-oauth-callback/index.ts", "utf8");

for (const token of [
  "FOR UPDATE",
  "public.nextway_gmail_send_preflight",
  "INSERT INTO nextway_private.gmail_send_attempts",
  "SET status = 'consumed'",
  "REVOKE ALL ON FUNCTION public.nextway_gmail_claim_send_attempt",
  "TO service_role",
  "gmail_send_oauth_states",
  "state_sha256",
  "requested_scopes",
  "dispatch_enabled', false",
]) assert.ok(migration.includes(token), "missing atomic/OAuth guard: " + token);

for (const token of [
  "gmail_atomic_claim_result_invalid",
  "gmail_second_claim_not_blocked",
  "gmail_oauth_state_hash_not_unique",
  "gmail_send_oauth_scope_overbroad",
]) assert.ok(postgres.includes(token), "missing PostgreSQL test: " + token);

// Existing OAuth remains read-only. This tranche only prepares a separate send consent state.
assert.ok(oauthStart.includes("gmail.readonly"));
assert.ok(oauthCallback.includes("gmail.readonly"));
assert.ok(!oauthStart.includes("gmail.send"));
assert.ok(!oauthCallback.includes("gmail.send"));
assert.ok(!/users\.messages\.send|gmail\.googleapis\.com\/gmail\/v1\/users\/me\/messages/i.test(migration + oauthStart + oauthCallback));
console.log("NEXTWAY Gmail atomic claim and OAuth preparation static contract: PASS");
