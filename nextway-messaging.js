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

  function planSequence(input, existingJobs, now) {
    const timestamp = now || new Date().toISOString();
    if (!input || typeof input !== "object") return { accepted: false, status: "blocked", errors: ["sequence_missing"], jobs: [] };
    const messages = Array.isArray(input.messages) ? input.messages : [];
    const errors = [];
    if (!nonEmpty(input.workspace_id)) errors.push("workspace_id_missing");
    if (!nonEmpty(input.lead_id)) errors.push("lead_id_missing");
    if (!nonEmpty(input.recipient_key)) errors.push("recipient_key_missing");
    if (!nonEmpty(input.sequence_key)) errors.push("sequence_key_missing");
    if (!CHANNELS.includes(input.channel)) errors.push("channel_unsupported");
    if (!validDate(input.start_at) || Date.parse(input.start_at) < Date.parse(timestamp)) errors.push("sequence_start_invalid");
    if (messages.length < 1 || messages.length > 5) errors.push("sequence_message_count_invalid");
    if (errors.length) return { accepted: false, status: "blocked", errors, jobs: [] };

    const planned = [];
    let previousDelay = -1;
    for (let index = 0; index < messages.length; index += 1) {
      const message = messages[index] || {};
      const delay = Number(message.delay_hours);
      if (!nonEmpty(message.body)) errors.push("message_body_missing_" + index);
      if (message.approved !== true || !validDate(message.approved_at) || !nonEmpty(message.approved_by)) {
        errors.push("message_not_human_approved_" + index);
      }
      if (!Number.isFinite(delay) || delay < 0 || (index === 0 && delay !== 0) || (index > 0 && delay <= previousDelay)) {
        errors.push("sequence_delay_invalid_" + index);
      }
      previousDelay = delay;
      const scheduledAt = new Date(Date.parse(input.start_at) + delay * 60 * 60 * 1000).toISOString();
      planned.push({
        id: input.sequence_key + ":" + (index + 1),
        workspace_id: input.workspace_id,
        lead_id: input.lead_id,
        recipient_key: input.recipient_key,
        channel: input.channel,
        body: message.body,
        idempotency_key: input.workspace_id + ":" + input.lead_id + ":" + input.sequence_key + ":step-" + (index + 1),
        scheduled_at: scheduledAt,
        authorization: input.authorization,
        approval: { approved: true, approved_at: message.approved_at, approved_by: message.approved_by },
        sequence_key: input.sequence_key,
        sequence_step: index + 1
      });
    }
    if (errors.length) return { accepted: false, status: "blocked", errors, jobs: [] };

    let queue = Array.isArray(existingJobs) ? existingJobs.slice() : [];
    const duplicate = planned.find(job => queue.some(item => item && item.workspace_id === job.workspace_id && item.idempotency_key === job.idempotency_key));
    if (duplicate) {
      return { accepted: false, status: "duplicate", errors: ["sequence_duplicate"], duplicate_job_id: duplicate.id || null, duplicate_step: duplicate.sequence_step, jobs: [] };
    }
    const accepted = [];
    for (const job of planned) {
      const result = enqueue(job, queue, timestamp);
      if (!result.accepted) {
        return { accepted: false, status: result.status, errors: result.errors || ["sequence_job_rejected"], jobs: accepted, rejected_job: result.job || null };
      }
      queue.push(result.job);
      accepted.push(result.job);
    }
    return {
      accepted: true,
      status: "scheduled",
      jobs: accepted,
      summary: summarize(accepted),
      simulated_only: true,
      provider_dispatch_enabled: false,
      persisted: false
    };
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
    planSequence,
    simulateDue,
    applyConversationEvent,
    summarize,
    isAuthorizationValid,
    dispatchEnabled: false
  });
});
