import assert from "node:assert/strict";
import persistence from "../nextway-messaging-persistence.js";
import messaging from "../nextway-messaging.js";

let calls = [];
const client = { rpc: async (name, args) => { calls.push({ name, args }); return { data: { ok: true }, error: null }; } };
const store = persistence.create(client);
const authorization = {
  workspace_id: "workspace-1", lead_id: "lead-1", purpose: "direct_marketing",
  legal_basis: "documented_permission", evidence_ref: "evidence-1", channels: ["email"],
  status: "approved", reviewed_at: "2026-12-10T09:00:00.000Z", valid_until: "2027-12-10T09:00:00.000Z",
  reviewed_by: "forged-user-id", revoked_at: null
};
const job = {
  workspace_id: "workspace-1", lead_id: "lead-1", channel: "email", sequence_step: 1,
  idempotency_key: "w1:l1:s1:step-1", scheduled_at: "2026-12-11T09:00:00.000Z",
  body: "Messaggio approvato", approval: { approved: true, approved_by: "user-1", approved_at: "2026-12-10T09:00:00.000Z" },
  provider_dispatch_enabled: false
};

assert.equal(store.dispatchEnabled, false);

const planned = messaging.planSequence({
  workspace_id: "workspace-1", lead_id: "lead-1", recipient_key: "lead-1",
  sequence_key: "planner-sequence-1", channel: "email",
  start_at: "2026-12-11T09:00:00.000Z",
  authorization: { status: "approved", basis: "documented_permission", purpose: "direct_marketing",
    channels: ["email"], reviewed_at: "2026-12-10T09:00:00.000Z", evidence_ref: "evidence-1" },
  messages: [{ body: "Messaggio generato dal pianificatore", approved: true,
    approved_by: "user-1", approved_at: "2026-12-10T09:00:00.000Z", delay_hours: 0 }]
}, [], "2026-12-10T10:00:00.000Z");
assert.equal(planned.accepted, true);
await store.enqueueSequence(planned);
assert.equal(calls.at(-1).args.p_sequence.workspace_id, "workspace-1");
assert.equal(calls.at(-1).args.p_sequence.sequence_key, "planner-sequence-1");
assert.equal(calls.at(-1).args.p_sequence.jobs[0].provider_dispatch_enabled, false);
assert.equal(calls.at(-1).args.p_sequence.jobs[0].sequence_step, 1);

await store.saveAuthorization({ ...planned.jobs[0].authorization, workspace_id: planned.jobs[0].workspace_id, lead_id: planned.jobs[0].lead_id });
assert.equal(calls.at(-1).name, persistence.RPC.saveAuthorization);
assert.equal(calls.at(-1).args.p_authorization.legal_basis, "documented_permission");
assert.equal(calls.at(-1).args.p_authorization.valid_until, null);
assert.equal(calls.at(-1).args.p_authorization.purpose, "direct_marketing");

await store.saveAuthorization(authorization);
assert.equal(calls.at(-1).name, persistence.RPC.saveAuthorization);
assert.equal(calls.at(-1).args.p_dispatch_enabled, false);
assert.equal(calls.at(-1).args.p_authorization.legal_basis, "documented_permission");
assert.equal("reviewed_by" in calls.at(-1).args.p_authorization, false);
assert.equal("revoked_at" in calls.at(-1).args.p_authorization, false);

await store.enqueueSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [job] });
assert.equal(calls.at(-1).name, persistence.RPC.enqueueSequence);
await store.revokeAuthorization({ workspace_id: "workspace-1", authorization_id: "auth-1", revoked_by: "forged-user-id", reason: "withdrawn" });
assert.equal(calls.at(-1).name, persistence.RPC.revokeAuthorization);
assert.equal("p_revoked_by" in calls.at(-1).args, false);

await store.recordInboundEvent({
  workspace_id: "workspace-1", lead_id: "lead-1", provider: "manual",
  provider_event_key: "evt-1", event_type: "opt_out", occurred_at: "2026-12-10T09:01:00.000Z"
});
assert.equal(calls.at(-1).name, persistence.RPC.recordInboundEvent);
await store.queueSnapshot({ workspace_id: "workspace-1", lead_id: "lead-1" });
assert.equal(calls.at(-1).name, persistence.RPC.queueSnapshot);
assert.equal(calls.at(-1).args.p_workspace_id, "workspace-1");
assert.equal(calls.at(-1).args.p_lead_id, "lead-1");
await assert.rejects(() => store.queueSnapshot({ workspace_id: "workspace-1" }), /lead_id_required/);

assert.throws(() => persistence.validateAuthorization({ ...authorization, legal_basis: "" }), /legal_basis_required/);
assert.throws(() => persistence.validateAuthorization({ ...authorization, status: "pending" }), /authorization_not_approved/);
assert.throws(() => persistence.validateAuthorization({ ...authorization, channels: ["unsupported"] }), /authorization_channel_unsupported/);
assert.throws(() => persistence.validateAuthorization({ ...authorization, reviewed_at: "not-a-date" }), /authorization_reviewed_at_invalid/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: true, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [job] }), /provider_dispatch_must_remain_disabled/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [{ ...job, provider_dispatch_enabled: true }] }), /provider_dispatch_must_remain_disabled/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [{ ...job, sequence_step: undefined }] }), /sequence_step_invalid_0/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [{ ...job, sequence_step: 6 }] }), /sequence_step_invalid_0/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [{ ...job, approval: { approved: false } }] }), /sequence_message_not_approved_0/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [job, { ...job, sequence_step: 2 }] }), /sequence_duplicate_idempotency_key/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [{ ...job, channel: "unknown" }] }), /sequence_channel_unsupported_0/);
assert.throws(() => persistence.validateSequence({ provider_dispatch_enabled: false, workspace_id: "workspace-1", lead_id: "lead-1", sequence_key: "s1", jobs: [{ ...job, scheduled_at: "invalid" }] }), /scheduled_at_invalid/);
await assert.rejects(() => store.claimDueJobs(), /dispatcher_disabled/);
await assert.rejects(() => store.dispatch(), /provider_dispatch_disabled/);
await assert.rejects(() => store.recordInboundEvent({ workspace_id: "workspace-1", lead_id: "lead-1", provider: "email-provider", provider_event_key: "evt-2", event_type: "reply", occurred_at: "2026-12-10T09:01:00Z" }), /unverified_provider_event_source/);
await assert.rejects(() => store.recordInboundEvent({ workspace_id: "workspace-1", lead_id: "lead-1", provider: "manual", provider_event_key: "evt-3", event_type: "unknown", occurred_at: "2026-12-10T09:01:00Z" }), /inbound_event_type_unsupported/);
await assert.rejects(() => store.recordInboundEvent({ workspace_id: "workspace-1", lead_id: "lead-1", provider: "manual", provider_event_key: "evt-4", event_type: "reply" }), /inbound_event_occurred_at_invalid/);
assert.equal(calls.length, 7);

console.log("NEXTWAY messaging persistence contract: 34 assertions passed.");
