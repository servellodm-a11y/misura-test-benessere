import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adapters = require("../nextway-messaging-adapters.js");
const registry = adapters.createRegistry();

assert.equal(adapters.dispatchEnabled, false);
assert.equal(registry.dispatchEnabled, false);
assert.equal(registry.has("manual"), true);
assert.equal(registry.has("email"), false);
assert.equal(registry.list().length, adapters.CHANNELS.length);
assert.equal(registry.list().find(item => item.channel === "email").can_send, false);
assert.throws(() => registry.get("email"), /provider_adapter_unavailable/);
assert.throws(() => registry.get("unknown"), /provider_channel_unsupported/);

const manual = registry.get("manual");
assert.equal(manual.dispatchEnabled, false);
assert.equal(manual.capabilities().can_prepare, true);
assert.equal(manual.capabilities().can_send, false);
assert.equal(manual.connectivityStatus().connected, false);

const draft = manual.prepareOutbound({
  workspace_id: "workspace-fixture",
  lead_id: "lead-fixture",
  channel: "whatsapp",
  body: "Messaggio sintetico non inviato.",
  idempotency_key: "fixture:manual:1",
  provider_dispatch_enabled: false
});
assert.equal(draft.accepted, true);
assert.equal(draft.status, "draft_ready_for_operator");
assert.equal(draft.provider, "manual");
assert.equal(draft.channel, "whatsapp");
assert.equal(draft.dispatch_attempted, false);
assert.equal(draft.sent, false);
assert.equal(draft.delivered, false);
assert.equal(draft.provider_dispatch_enabled, false);
assert.equal(draft.body, "Messaggio sintetico non inviato.");

assert.throws(() => manual.prepareOutbound({
  workspace_id: "workspace-fixture", lead_id: "lead-fixture", channel: "carrier_pigeon",
  body: "No", idempotency_key: "x", provider_dispatch_enabled: false
}), /manual_adapter_channel_mismatch/);
assert.throws(() => manual.prepareOutbound({
  workspace_id: "workspace-fixture", lead_id: "lead-fixture", channel: "manual",
  body: "No", idempotency_key: "x", provider_dispatch_enabled: true
}), /provider_dispatch_must_remain_disabled/);
assert.throws(() => manual.prepareOutbound({
  workspace_id: "workspace-fixture", lead_id: "lead-fixture", channel: "manual",
  body: "", idempotency_key: "x", provider_dispatch_enabled: false
}), /message_body_required/);

const inbound = manual.normalizeInbound({
  workspace_id: "workspace-fixture",
  lead_id: "lead-fixture",
  event_key: "operator-entry-1",
  channel: "whatsapp",
  event_type: "reply",
  body: "Risposta inserita manualmente per collaudo.",
  occurred_at: "2026-12-11T10:00:00.000Z"
});
assert.equal(inbound.provider, "manual");
assert.equal(inbound.direction, "inbound");
assert.equal(inbound.channel, "whatsapp");
assert.equal(inbound.event_type, "reply");
assert.equal(inbound.provider_verified, false);
assert.equal(inbound.webhook_verified, false);
assert.equal(inbound.verification_status, "operator_entered");
assert.throws(() => manual.normalizeInbound({
  workspace_id: "workspace-fixture", lead_id: "lead-fixture", event_key: "bad",
  body: "Data non valida", occurred_at: "not-a-date"
}), /occurred_at_invalid/);

await assert.rejects(() => manual.sendApproved({}), /provider_dispatch_disabled/);
assert.throws(() => manual.recordOutcome({}), /manual_outcome_requires_explicit_operator_workflow/);

const source = await readFile(new URL("../nextway-messaging-adapters.js", import.meta.url), "utf8");
assert.doesNotMatch(source, /fetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//);
assert.doesNotMatch(source, /process\.env|localStorage|sessionStorage/);

console.log("NEXTWAY messaging adapters: PASS (36 assertions)");
