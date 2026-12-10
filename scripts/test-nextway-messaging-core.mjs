import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const messaging = require("../nextway-messaging.js");
const now = "2026-12-10T09:00:00.000Z";
const validJob = {
  id: "job-1",
  workspace_id: "workspace-1",
  lead_id: "lead-1",
  recipient_key: "lead:lead-1",
  channel: "email",
  body: "Messaggio di prova non inviato.",
  idempotency_key: "workspace-1:lead-1:first-contact:v1",
  scheduled_at: "2026-12-10T10:00:00.000Z",
  authorization: {
    status: "approved",
    basis: "documented_permission_reviewed",
    purpose: "direct_marketing",
    channels: ["email"],
    reviewed_at: "2026-12-09T10:00:00.000Z",
    evidence_ref: "crm://authorization/record-1",
    revoked_at: null,
    expires_at: "2027-12-09T10:00:00.000Z"
  }
};

assert.equal(messaging.dispatchEnabled, false);
assert.deepEqual(messaging.validateJob(validJob, now), []);
assert.ok(messaging.validateJob({ ...validJob, authorization: null }, now).includes("contact_authorization_missing_or_invalid"));
assert.ok(messaging.validateJob({ ...validJob, channel: "whatsapp" }, now).includes("contact_authorization_missing_or_invalid"));
assert.ok(messaging.validateJob({ ...validJob, authorization: { ...validJob.authorization, revoked_at: now } }, now).includes("contact_authorization_missing_or_invalid"));
assert.ok(messaging.validateJob({ ...validJob, authorization: { ...validJob.authorization, expires_at: "2026-12-10T08:59:00.000Z" } }, now).includes("contact_authorization_missing_or_invalid"));

const first = messaging.enqueue(validJob, [], now);
assert.equal(first.accepted, true);
assert.equal(first.job.status, "scheduled");
assert.equal(first.job.simulated_only, true);
assert.equal(first.job.provider_dispatch_enabled, false);
assert.equal(messaging.enqueue(validJob, [first.job], now).status, "duplicate");

const due = messaging.simulateDue([{ ...first.job, scheduled_at: "2026-12-10T08:59:00.000Z" }], now);
assert.equal(due[0].status, "simulated");
assert.equal(due[0].provider_dispatch_enabled, false);
assert.equal(due[0].delivery_claimed, false);
assert.equal(messaging.simulateDue([first.job], now)[0].status, "scheduled");

const stopped = messaging.applyConversationEvent([first.job], {
  workspace_id: "workspace-1", lead_id: "lead-1", type: "reply_received", occurred_at: now
});
assert.equal(stopped[0].status, "cancelled");
assert.equal(stopped[0].cancellation_reason, "reply_received");

const optOut = messaging.applyConversationEvent([first.job], {
  workspace_id: "workspace-1", lead_id: "lead-1", type: "opt_out", occurred_at: now
});
assert.equal(optOut[0].status, "cancelled");
assert.equal(optOut[0].cancellation_reason, "opt_out");

const unrelated = messaging.applyConversationEvent([first.job], {
  workspace_id: "workspace-1", lead_id: "lead-2", type: "reply_received", occurred_at: now
});
assert.equal(unrelated[0].status, "scheduled");

const blocked = messaging.enqueue({
  ...validJob,
  authorization: { ...validJob.authorization, status: "pending" }
}, [], now);
assert.equal(blocked.accepted, false);
assert.equal(blocked.status, "blocked");

assert.deepEqual(messaging.summarize([first.job, due[0], blocked.job]), {
  scheduled: 1, simulated: 1, blocked: 1, cancelled: 0, suppressed: 0, failed: 0, sent: 0
});

const sequence = messaging.planSequence({
  workspace_id: "workspace-1", lead_id: "lead-1", recipient_key: "lead:lead-1",
  channel: "email", sequence_key: "welcome-v1", start_at: "2026-12-10T10:00:00.000Z",
  authorization: validJob.authorization,
  messages: [
    { body: "Primo contatto approvato.", delay_hours: 0, approved: true, approved_at: now, approved_by: "operator-1" },
    { body: "Follow-up approvato.", delay_hours: 72, approved: true, approved_at: now, approved_by: "operator-1" }
  ]
}, [], now);
assert.equal(sequence.accepted, true);
assert.equal(sequence.jobs.length, 2);
assert.equal(sequence.jobs[1].scheduled_at, "2026-12-13T10:00:00.000Z");
assert.equal(sequence.jobs[0].approval.approved_by, "operator-1");
assert.equal(sequence.provider_dispatch_enabled, false);
assert.equal(sequence.persisted, false);

const unapprovedSequence = messaging.planSequence({
  workspace_id: "workspace-1", lead_id: "lead-1", recipient_key: "lead:lead-1",
  channel: "email", sequence_key: "welcome-v2", start_at: "2026-12-10T10:00:00.000Z",
  authorization: validJob.authorization,
  messages: [{ body: "Bozza non approvata.", delay_hours: 0, approved: false }]
}, [], now);
assert.equal(unapprovedSequence.accepted, false);
assert.ok(unapprovedSequence.errors.includes("message_not_human_approved_0"));

const duplicateSequence = messaging.planSequence({
  workspace_id: "workspace-1", lead_id: "lead-1", recipient_key: "lead:lead-1",
  channel: "email", sequence_key: "welcome-v1", start_at: "2026-12-10T10:00:00.000Z",
  authorization: validJob.authorization,
  messages: [{ body: "Primo contatto approvato.", delay_hours: 0, approved: true, approved_at: now, approved_by: "operator-1" }]
}, sequence.jobs, now);
assert.equal(duplicateSequence.accepted, false);
assert.equal(duplicateSequence.status, "duplicate");

console.log("NEXTWAY messaging core: PASS (30 safety assertions)");
