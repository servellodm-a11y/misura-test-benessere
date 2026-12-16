import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const gmail = require("../nextway-messaging-gmail-send.js");

assert.equal(gmail.dispatchEnabled, false);
assert.equal(gmail.SCOPE, "https://www.googleapis.com/auth/gmail.send");

const valid = {
  to: "lead@example.com",
  contact_verification_status: "verified",
  verified_contact_email: "lead@example.com",
  channel: "email",
  lead_identity_status: "confirmed",
  lead_manually_reviewed: true,
  authorization: {
    status: "approved",
    purpose: "direct_marketing",
    channels: ["email"],
    legal_basis: "Base giuridica documentata nel fascicolo.",
    evidence_ref: "evidence-fixture-001",
    reviewed_at: "2026-12-16T08:00:00.000Z"
  },
  approval: {
    approved: true,
    confirmed_by_human: true,
    approved_by: "operator-fixture",
    approved_at: "2026-12-16T08:00:00.000Z"
  },
  subject: "Informazioni richieste",
  body: "Buongiorno, questo è un messaggio di prova non inviato.",
  idempotency_key: "fixture-email-001"
};

const prepared = gmail.prepareApprovedEmail(valid);
assert.equal(prepared.provider, "gmail");
assert.equal(prepared.channel, "email");
assert.equal(prepared.recipient, "lead@example.com");
assert.equal(prepared.prepared, true);
assert.equal(prepared.sent, false);
assert.equal(prepared.dispatch_attempted, false);
assert.equal(prepared.provider_dispatch_enabled, false);
assert.ok(prepared.raw.length > 20);

assert.throws(() => gmail.prepareApprovedEmail({ ...valid, contact_verification_status: "unverified" }), /recipient_not_verified/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, verified_contact_email: "other@example.com" }), /recipient_does_not_match_verified_contact/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, lead_identity_status: "pending" }), /lead_not_verified_and_reviewed/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, approval: { ...valid.approval, confirmed_by_human: false } }), /human_send_approval_required/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, authorization: { ...valid.authorization, status: "revoked", revoked_at: "2026-12-16T08:01:00Z" } }), /email_authorization_missing_or_invalid/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, authorization: { ...valid.authorization, channels: ["linkedin"] } }), /email_authorization_missing_or_invalid/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, authorization: { ...valid.authorization, valid_until: "2020-01-01T00:00:00.000Z" } }), /email_authorization_expired/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, to: "bad-address" }), /recipient_email_invalid/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, to: "lead@example.com\r\nBcc: other@example.com" }), /recipient_header_injection/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, subject: "Hello\r\nBcc: other@example.com" }), /subject_header_injection/);
assert.throws(() => gmail.prepareApprovedEmail({ ...valid, idempotency_key: "" }), /idempotency_key_invalid/);

const adapter = gmail.createAdapter({ dispatchEnabled: false, transport: async () => ({ sent: true }) });
assert.equal(adapter.dispatchEnabled, false);
assert.equal(adapter.capabilities().can_send, false);
await assert.rejects(() => adapter.sendApproved(prepared), /gmail_provider_dispatch_disabled/);

const incomplete = gmail.createAdapter({ dispatchEnabled: true });
await assert.rejects(() => incomplete.sendApproved(prepared), /gmail_provider_dispatch_disabled/);

console.log("NEXTWAY Gmail approved-send scaffold: PASS");
