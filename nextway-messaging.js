(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessaging = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CHANNELS = Object.freeze(["email", "whatsapp", "facebook_messenger", "instagram_direct", "linkedin", "sms", "manual"]);
  const STOP_EVENTS = Object.freeze(["reply_received", "opt_out", "negative_reply", "appointment_booked", "manual_pause", "lead_archived", "lead_disqualified"]);
  const TERMINAL_STATES = Object.freeze(["simulated", "sent", "cancelled", "suppressed", "failed"]);

  function nonEmpty(value) {
    return typeof value === "string" && value.trim().length > 0;
  }

  function validDate(value) {
    return nonEmpty(value) && Number.isFinite(Date.parse(value));
  }

  function isAuthorizationValid(job, now) {
    const authorization = job && job.authorization;
    if (!authorization || authorization.status !== "approved") return false;
    if (!nonEmpty(authorization.basis) || authorization.purpose !== "direct_marketing") return false;
    if (!Array.isArray(authorization.channels) || !authorization.channels.includes(job.channel)) return false;
    if (!validDate(authorization.reviewed_at) || !nonEmpty(authorization.evidence_ref)) return false;
    if (authorization.revoked_at) return false;
    if (authorization.expires_at && (!validDate(authorization.expires_at) || Date.parse(authorization.expires_at) <= Date.parse(now))) return false;
    return true;
  }

  function validateJob(job, now) {
    const errors = [];
    if (!job || typeof job !== "object") return ["job_missing"];
    if (!nonEmpty(job.workspace_id)) errors.push("workspace_id_missing");
    if (!nonEmpty(job.lead_id)) errors.push("lead_id_missing");
    if (!nonEmpty(job.recipient_key)) errors.push("recipient_key_missing");
    if (!CHANNELS.includes(job.channel)) errors.push("channel_unsupported");
    if (!nonEmpty(job.body)) errors.push("message_body_missing");
    if (!nonEmpty(job.idempotency_key)) errors.push("idempotency_key_missing");
    if (!validDate(job.scheduled_at)) errors.push("scheduled_at_invalid");
    if (!isAuthorizationValid(job, now)) errors.push("contact_authorization_missing_or_invalid");
    return errors;
  }

  function enqueue(job, existingJobs, now) {
    const timestamp = now || new Date().toISOString();
    const queue = Array.isArray(existingJobs) ? existingJobs : [];
    const errors = validateJob(job, timestamp);
    if (errors.length) {
      return { accepted: false, status: "blocked", errors, job: Object.assign({}, job, { status: "blocked", block_reasons: errors }) };
    }
    const duplicate = queue.find((item) => item && item.workspace_id === job.workspace_id && item.idempotency_key === job.idempotency_key);
    if (duplicate) return { accepted: false, status: "duplicate", duplicate_job_id: duplicate.id || null };
    if (Date.parse(job.scheduled_at) < Date.parse(timestamp)) {
      return { accepted: false, status: "blocked", errors: ["scheduled_at_in_past"] };
    }
    const queuedJob = Object.assign({}, job, {
      status: "scheduled",
      created_at: timestamp,
      simulated_only: true,
      provider_dispatch_enabled: false
    });
    return { accepted: true, status: "scheduled", job: queuedJob };
  }

  function simulateDue(jobs, now) {
    const timestamp = now || new Date().toISOString();
    return (Array.isArray(jobs) ? jobs : []).map((job) => {
      if (!job || job.status !== "scheduled" || !validDate(job.scheduled_at) || Date.parse(job.scheduled_at) > Date.parse(timestamp)) return job;
      const errors = validateJob(job, timestamp);
      if (errors.length) return Object.assign({}, job, { status: "blocked", block_reasons: errors });
      return Object.assign({}, job, {
        status: "simulated",
        simulated_at: timestamp,
        provider_dispatch_enabled: false,
        delivery_claimed: false
      });
    });
  }

  function applyConversationEvent(jobs, event) {
    const list = Array.isArray(jobs) ? jobs : [];
    if (!event || !nonEmpty(event.workspace_id) || !nonEmpty(event.lead_id) || !STOP_EVENTS.includes(event.type)) return list.slice();
    return list.map((job) => {
      if (!job || job.workspace_id !== event.workspace_id || job.lead_id !== event.lead_id) return job;
      if (TERMINAL_STATES.includes(job.status) || job.status === "cancelled" || job.status === "suppressed") return job;
      return Object.assign({}, job, {
        status: "cancelled",
        cancellation_reason: event.type,
        cancelled_at: event.occurred_at || new Date().toISOString()
      });
    });
  }

  function summarize(jobs) {
    const summary = { scheduled: 0, simulated: 0, blocked: 0, cancelled: 0, suppressed: 0, failed: 0, sent: 0 };
    (Array.isArray(jobs) ? jobs : []).forEach((job) => {
      if (job && Object.prototype.hasOwnProperty.call(summary, job.status)) summary[job.status] += 1;
    });
    return summary;
  }

  return Object.freeze({
    CHANNELS,
    STOP_EVENTS,
    validateJob,
    enqueue,
    simulateDue,
    applyConversationEvent,
    summarize,
    isAuthorizationValid,
    dispatchEnabled: false
  });
});
