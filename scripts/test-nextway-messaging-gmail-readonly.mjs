import assert from "node:assert/strict";
import "../nextway-messaging-gmail-readonly.js";

const gmail = globalThis.NEXTWAYMessagingGmailReadOnly;
assert.ok(gmail);
assert.deepEqual(gmail.OAUTH_SCOPES, ["https://www.googleapis.com/auth/gmail.readonly"]);

const status = gmail.status();
assert.equal(status.provider, "gmail");
assert.equal(status.mode, "oauth_pending_read_only");
assert.equal(status.connected, false);
assert.equal(status.oauth_authorized, false);
assert.equal(status.can_read, false);
assert.equal(status.can_create_drafts, false);
assert.equal(status.can_send, false);
assert.equal(status.token_storage_enabled, false);

const adapter = gmail.createAdapter();
assert.equal(adapter.dispatchEnabled, false);
await assert.rejects(adapter.listMessages(), /gmail_account_not_connected_oauth_authorization_required/);
await assert.rejects(adapter.sendMessage(), /gmail_read_only_adapter_send_not_supported/);
await assert.rejects(adapter.createDraft(), /gmail_read_only_adapter_draft_write_not_supported/);

console.log("NEXTWAY Gmail read-only scaffold: PASS (14 assertions)");
