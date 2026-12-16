import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const adapter = await read("../nextway-messaging-gmail-readonly.js");
const ui = await read("../nextway-messaging-ui.js");
const reader = await read("../supabase/functions/nextway-gmail-read/index.ts");

assert.match(adapter, /nextway-gmail-oauth-start/);
assert.match(adapter, /nextway-gmail-read/);
assert.match(adapter, /accounts\.google\.com/);
assert.match(adapter, /gmail\.readonly/);
assert.match(adapter, /connected_read_only/);
assert.match(adapter, /can_send: false/);
assert.match(adapter, /can_create_drafts: false/);
assert.match(ui, /nwm-gmail-connect/);
assert.match(ui, /nwm-gmail-read/);
assert.match(ui, /location\.assign\(authorizationUrl\)/);
assert.match(ui, /gmailApi\.listThreads/);
assert.match(ui, /gmailApi\.callbackMessage/);
assert.match(ui, /replaceState/);
assert.match(ui, /Gmail resta in sola lettura/);
assert.match(ui, /renderGmailThreads/);
assert.match(reader, /status_only === true/);
assert.match(reader, /format=metadata/);
assert.match(ui, /Gmail · autorizzazione separata per invio approvato/);
assert.match(ui, /nextway-gmail-send-oauth-start/);
assert.match(ui, /connected_send_authorized/);
assert.match(ui, /L'invio NEXTWAY resta disabilitato/);
assert.doesNotMatch(ui, /users\/me\/messages\/send|gmail\.modify/);
assert.doesNotMatch(adapter, /gmail\.send|gmail\.modify/);

console.log("NEXTWAY Gmail UI explicit OAuth and manual-read contract: PASS (19 assertions)");
