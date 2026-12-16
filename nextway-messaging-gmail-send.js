(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessagingGmailSend = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SCOPE = "https://www.googleapis.com/auth/gmail.send";
  const MAX_BODY_LENGTH = 100000;

  function requiredText(value, field, max = 500) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
      throw new Error(field + "_invalid");
    }
    return value.trim();
  }

  function safeHeader(value, field, max = 300) {
    const text = requiredText(value, field, max);
    if (/[\\r\\n\\0]/.test(text)) throw new Error(field + "_header_injection");
    return text;
  }

  function validEmail(value) {
    return typeof value === "string" && value.length <= 254 &&
      /^[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+$/.test(value);
  }

  function base64Url(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
  }

  function wrapBase64(value) {
    return value.match(/.{1,76}/g)?.join("\\r\\n") || "";
  }

  function encodeHeader(value) {
    const bytes = new TextEncoder().encode(value);
    return "=?UTF-8?B?" + btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join("")) + "?=";
  }

  function prepareApprovedEmail(input) {
    const value = input && typeof input === "object" ? input : {};
    const to = safeHeader(value.to, "recipient", 254).toLowerCase();
    if (!validEmail(to)) throw new Error("recipient_email_invalid");
    if (value.contact_verification_status !== "verified") throw new Error("recipient_not_verified");
    const verifiedEmail = safeHeader(value.verified_contact_email, "verified_contact_email", 254).toLowerCase();
    if (!validEmail(verifiedEmail) || verifiedEmail !== to) throw new Error("recipient_does_not_match_verified_contact");
    if (value.channel !== "email") throw new Error("channel_must_be_email");
    if (value.lead_identity_status !== "confirmed" || value.lead_manually_reviewed !== true) {
      throw new Error("lead_not_verified_and_reviewed");
    }
    if (!value.authorization || value.authorization.status !== "approved" ||
        value.authorization.purpose !== "direct_marketing" ||
        !Array.isArray(value.authorization.channels) ||
        !value.authorization.channels.includes("email") ||
        value.authorization.revoked_at) {
      throw new Error("email_authorization_missing_or_invalid");
    }
    requiredText(value.authorization.legal_basis, "legal_basis", 2000);
    requiredText(value.authorization.evidence_ref, "evidence_ref", 1000);
    if (!Number.isFinite(Date.parse(value.authorization.reviewed_at))) throw new Error("authorization_review_timestamp_invalid");
    if (value.authorization.valid_until &&
        (!Number.isFinite(Date.parse(value.authorization.valid_until)) || Date.parse(value.authorization.valid_until) <= Date.now())) {
      throw new Error("email_authorization_expired");
    }
    if (!value.approval || value.approval.approved !== true ||
        value.approval.confirmed_by_human !== true) {
      throw new Error("human_send_approval_required");
    }
    requiredText(value.approval.approved_by, "approved_by", 200);
    if (!Number.isFinite(Date.parse(value.approval.approved_at)) || Date.parse(value.approval.approved_at) > Date.now()) {
      throw new Error("approval_timestamp_invalid");
    }
    const subject = safeHeader(value.subject, "subject", 300);
    const body = requiredText(value.body, "body", MAX_BODY_LENGTH);
    const messageId = safeHeader(value.idempotency_key, "idempotency_key", 200);
    const mime = [
      "To: " + to,
      "Subject: " + encodeHeader(subject),
      "Message-ID: <" + messageId.replace(/[^a-zA-Z0-9._-]/g, "-") + "@nextway.invalid>",
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      wrapBase64(btoa(Array.from(new TextEncoder().encode(body), byte => String.fromCharCode(byte)).join("")))
    ].join("\\r\\n");
    return Object.freeze({
      provider: "gmail",
      channel: "email",
      recipient: to,
      idempotency_key: messageId,
      raw: base64Url(new TextEncoder().encode(mime)),
      prepared: true,
      sent: false,
      dispatch_attempted: false,
      provider_dispatch_enabled: false
    });
  }

  function createAdapter(options) {
    const settings = options || {};
    const transport = typeof settings.transport === "function" ? settings.transport : null;
    return Object.freeze({
      channel: "email",
      dispatchEnabled: false,
      capabilities() {
        return Object.freeze({
          provider: "gmail",
          can_prepare: true,
          can_send: false,
          required_scope: SCOPE,
          status: "send_provider_disabled"
        });
      },
      prepareApprovedEmail,
      async sendApproved() {
        if (!settings.dispatchEnabled || !transport) {
          throw new Error("gmail_provider_dispatch_disabled");
        }
        throw new Error("gmail_send_transport_not_implemented");
      }
    });
  }

  return Object.freeze({ SCOPE, prepareApprovedEmail, createAdapter, dispatchEnabled: false });
});
