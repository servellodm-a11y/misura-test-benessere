import assert from "node:assert/strict";
import "../nextway-messaging-gmail-readonly.js";

const gmail = globalThis.NEXTWAYMessagingGmailReadOnly;
assert.ok(gmail);
assert.equal(gmail.SCOPE, "https://www.googleapis.com/auth/gmail.readonly");

const status = gmail.status();
assert.equal(status.provider, "gmail");
assert.equal(status.mode, "oauth_pending_read_only");
assert.equal(status.connected, false);
assert.equal(status.can_read, false);
assert.equal(status.can_create_drafts, false);
assert.equal(status.can_send, false);
assert.deepEqual(status.scopes_required_for_future_connection, [gmail.SCOPE]);
assert.equal(typeof gmail.getStatus, "function");
assert.equal(typeof gmail.startOAuth, "function");
assert.equal(typeof gmail.listThreads, "function");
assert.equal(typeof gmail.callbackMessage, "function");

const calls = [];
const client = { functions: { invoke: async (name, options) => {
  calls.push({ name, options });
  if (name === "nextway-gmail-oauth-start") return { data: { authorization_url: "https://accounts.google.com/o/oauth2/v2/auth?scope=gmail.readonly", scopes: [gmail.SCOPE] }, error: null };
  return { data: { connected: true, can_read: true, can_send: false, can_create_drafts: false, email: "reader@example.com", threads: [{ thread_id: "t1", subject: "Test" }] }, error: null };
} } };
const url = await gmail.startOAuth(client);
assert.match(url, /^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth/);
assert.equal(calls[0].name, "nextway-gmail-oauth-start");
const statusResult = await gmail.getStatus(client);
assert.equal(statusResult.connected, true);
assert.equal(calls[1].options.body.status_only, true);
const listed = await gmail.listThreads(client, { max_results: 3 });
assert.equal(listed.email, "reader@example.com");
assert.equal(listed.threads.length, 1);
assert.equal(calls[2].name, "nextway-gmail-read");
assert.equal(calls[2].options.body.max_results, 3);
assert.equal(gmail.callbackMessage("?gmail_oauth=connected_read_only").result, "connected_read_only");
assert.equal(gmail.callbackMessage("?gmail_oauth=connected_read_only").message.includes("lettura è limitata"), true);
assert.equal(gmail.callbackMessage(""), null);
await assert.rejects(gmail.startOAuth({ functions: { invoke: async () => ({ data: { authorization_url: "https://evil.example/steal" }, error: null }) } }), /non sicuro/);
assert.equal("sendMessage" in gmail, false);
assert.equal("createDraft" in gmail, false);

console.log("NEXTWAY Gmail read-only adapter: PASS (25 assertions)");


// Keep the Gmail send preparation contract inside the existing CI-triggered Gmail test path.
await import("../nextway-messaging-gmail-send.js");
const gmailSend = globalThis.NEXTWAYMessagingGmailSend;
assert.equal(gmailSend.dispatchEnabled, false);
assert.equal(gmailSend.createAdapter().capabilities().can_send, false);
await assert.rejects(() => gmailSend.createAdapter().sendApproved({}), /gmail_provider_dispatch_disabled/);
console.log("NEXTWAY Gmail approved-send scaffold remains disabled: PASS");
