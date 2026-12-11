import assert from "node:assert/strict";
import "../nextway-messaging.js";
import "../nextway-messaging-persistence.js";
import "../nextway-messaging-adapters.js";\nimport "../nextway-messaging-ui.js";

const now = "2026-12-10T10:00:00.000Z";
const plan = globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, {
  now,
  actor_id: "10000000-0000-4000-8000-000000000001",
  workspace_id: "20000000-0000-4000-8000-000000000001",
  lead_id: "30000000-0000-4000-8000-000000000001",
  conversation_id: "40000000-0000-4000-8000-000000000001",
  channel: "email",
  legal_basis: "documented_permission",
  evidence_ref: "fixture:consent",
  first_message: "Primo contatto approvato",
  follow_ups: ["Follow-up 1", "", "Follow-up 3"],
  sequence_key: "ui-sequence-1"
});

const registry = globalThis.NEXTWAYMessagingAdapters.createRegistry();
const statuses = globalThis.NEXTWAYMessagingUI.providerStatus(registry);
assert.equal(statuses.length, 7);
assert.equal(statuses.find(item => item.channel === "manual").available, true);
assert.equal(statuses.find(item => item.channel === "manual").can_send, false);
assert.equal(statuses.find(item => item.channel === "email").available, false);
assert.equal(statuses.find(item => item.channel === "email").implemented, false);
assert.equal(statuses.find(item => item.channel === "whatsapp").available, false);
assert.equal(statuses.find(item => item.channel === "linkedin").available, false);
assert.ok(statuses.every(item => item.can_send === false));

assert.equal(plan.accepted, true);
assert.equal(plan.jobs.length, 3);
assert.equal(plan.workspace_id, "20000000-0000-4000-8000-000000000001");
assert.equal(plan.lead_id, "30000000-0000-4000-8000-000000000001");
assert.equal(plan.conversation_id, "40000000-0000-4000-8000-000000000001");
assert.equal(plan.sequence_key, "ui-sequence-1");
assert.equal(plan.provider_dispatch_enabled, false);
assert.deepEqual(plan.jobs.map(job => job.sequence_step), [1, 2, 3]);
assert.deepEqual(plan.jobs.map(job => job.approval.approved_by), [
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000001"
]);
assert.deepEqual(plan.jobs.map(job => job.approval.approved), [true, true, true]);
assert.deepEqual(plan.jobs.map(job => job.provider_dispatch_enabled), [false, false, false]);
assert.equal(plan.jobs[0].scheduled_at, "2026-12-10T10:01:00.000Z");
assert.equal(plan.jobs[1].scheduled_at, "2026-12-11T10:01:00.000Z");
assert.equal(plan.jobs[2].scheduled_at, "2026-12-17T10:01:00.000Z");

const persistedShape = globalThis.NEXTWAYMessagingPersistence.validateSequence(plan);
assert.equal(persistedShape.jobs.length, 3);
assert.equal(persistedShape.provider_dispatch_enabled, false);
assert.equal(persistedShape.jobs[2].sequence_step, 3);

const retryInput = {
  now,
  actor_id: "10000000-0000-4000-8000-000000000001",
  workspace_id: "20000000-0000-4000-8000-000000000001",
  lead_id: "30000000-0000-4000-8000-000000000001",
  channel: "email",
  legal_basis: "documented_permission",
  evidence_ref: "fixture:consent",
  first_message: "Retry-safe first contact",
  follow_ups: ["Retry-safe follow-up"]
};
const retryA = globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, retryInput);
const retryB = globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, retryInput);
assert.equal(retryA.sequence_key, retryB.sequence_key);

assert.throws(() => globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, {
  now, actor_id: "user", workspace_id: "workspace", lead_id: "lead", channel: "email",
  legal_basis: "documented_permission", evidence_ref: "proof", first_message: ""
}), /messaging_approval_fields_required/);

console.log("NEXTWAY messaging UI contract: PASS (26 assertions)");
