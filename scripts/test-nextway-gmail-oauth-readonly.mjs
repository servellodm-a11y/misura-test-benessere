import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const migration = await read("../supabase/migrations/20261215100000_nextway_gmail_oauth_readonly.sql");
const start = await read("../supabase/functions/nextway-gmail-oauth-start/index.ts");
const callback = await read("../supabase/functions/nextway-gmail-oauth-callback/index.ts");
const reader = await read("../supabase/functions/nextway-gmail-read/index.ts");
const config = await read("../supabase/config.toml");

assert.match(migration, /nextway_gmail_oauth_states/);
assert.match(migration, /nextway_gmail_connections/);
assert.match(migration, /revoke all on public\.nextway_gmail_connections from anon, authenticated/i);
assert.match(migration, /grant all on public\.nextway_gmail_connections to service_role/i);
assert.match(start, /keys\.default[\s\S]*NEXTWAY_SERVICE_ROLE_KEY/, "Gmail OAuth start must prefer the injected Supabase secret key");
assert.match(callback, /keys\.default[\s\S]*NEXTWAY_SERVICE_ROLE_KEY/, "Gmail OAuth callback must prefer the injected Supabase secret key");
assert.match(reader, /keys\.default[\s\S]*NEXTWAY_SERVICE_ROLE_KEY/, "Gmail reader must prefer the injected Supabase secret key");
assert.match(start, /gmail\.readonly/);
assert.match(start, /auth\.getUser/);
assert.match(start, /nextway_is_profile_active|active/);
assert.match(start, /expires_at/);
assert.match(callback, /AES-GCM/);
assert.match(callback, /consumed_at/);
assert.match(callback, /gmail\.readonly/);
assert.match(callback, /scope !== "https:\/\/www\.googleapis\.com\/auth\/gmail\.readonly"/);
assert.match(callback, /gmail\.googleapis\.com\/gmail\/v1\/users\/me\/profile/);
assert.match(reader, /auth\.getUser/);
assert.match(reader, /AES-GCM/);
assert.match(reader, /grant_type: "refresh_token"/);
assert.match(reader, /format=metadata/);
assert.match(reader, /can_send: false/);
assert.match(reader, /can_create_drafts: false/);
assert.doesNotMatch(reader, /users\/me\/messages\/send|users\/me\/drafts/);
assert.match(config, /\[functions\.nextway-gmail-oauth-start\][\s\S]*?verify_jwt = true/);
assert.match(config, /\[functions\.nextway-gmail-oauth-callback\][\s\S]*?verify_jwt = false/);
assert.match(config, /\[functions\.nextway-gmail-read\][\s\S]*?verify_jwt = true/);

console.log("NEXTWAY Gmail OAuth read-only foundation: PASS (21 assertions)");
