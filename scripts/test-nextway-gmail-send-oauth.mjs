import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync("supabase/migrations/20261216140000_nextway_gmail_send_oauth_credentials.sql", "utf8");
const start = fs.readFileSync("supabase/functions/nextway-gmail-send-oauth-start/index.ts", "utf8");
const callback = fs.readFileSync("supabase/functions/nextway-gmail-send-oauth-callback/index.ts", "utf8");
const config = fs.readFileSync("supabase/config.toml", "utf8");

assert.match(callback, /secretKeys\.default[\s\S]*NEXTWAY_SERVICE_ROLE_KEY/, "Gmail send callback must prefer the injected Supabase secret key");
for (const token of [
  "gmail_send_credentials",
  "AES-256-GCM",
  "nextway_gmail_create_send_oauth_state",
  "nextway_gmail_consume_send_oauth_state",
  "nextway_gmail_store_send_connection",
  "nextway_has_workspace_access",
  "v_profile_active",
  "TO authenticated",
  "TO service_role",
  "REVOKE ALL",
]) assert.ok(migration.includes(token), "missing OAuth persistence security control: " + token);

for (const token of [
  "auth.getUser(accessToken)",
  "nextway_gmail_create_send_oauth_state",
  "crypto.getRandomValues",
  "gmail.send",
  "access_type: \"offline\"",
  "prompt: \"consent\"",
  "dispatch_enabled: false",
]) assert.ok(start.includes(token), "missing OAuth start control: " + token);

for (const token of [
  "nextway_gmail_consume_send_oauth_state",
  "stateRow.redirect_uri !== redirectUri",
  "oauth2.googleapis.com/token",
  "openidconnect.googleapis.com/v1/userinfo",
  "identity.email_verified !== true",
  "AES-GCM",
  "nextway_gmail_store_send_connection",
  "refresh_token_ciphertext",
]) assert.ok(callback.includes(token), "missing OAuth callback control: " + token);

assert.ok(!/gmail\.googleapis\.com\/gmail\/v1\/users\/me\/messages|users\.messages\.send/i.test(start + callback));
assert.ok(!/NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY|GOOGLE_OAUTH_CLIENT_SECRET/.test(start));
assert.ok(config.includes("[functions.nextway-gmail-send-oauth-start]"));
assert.ok(config.includes("verify_jwt = true"));
assert.ok(config.includes("[functions.nextway-gmail-send-oauth-callback]"));
assert.ok(config.includes("verify_jwt = false"));
console.log("NEXTWAY Gmail send OAuth static contract: PASS");
