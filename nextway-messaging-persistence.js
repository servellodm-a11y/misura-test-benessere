(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessagingPersistence = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const RPC = Object.freeze({
    saveAuthorization: "nextway_messaging_save_authorization",
    revokeAuthorization: "nextway_messaging_revoke_authorization",
    enqueueSequence: "nextway_messaging_enqueue_sequence",
    recordInboundEvent: "nextway_messaging_record_inbound_event",
    queueSnapshot: "nextway_messaging_queue_snapshot"
  });
  const CHANNELS = Object.freeze(["email", "whatsapp", "facebook_messenger", "instagram_direct", "linkedin", "sms", "manual"]);
  const EVENT_TYPES = Object.freeze(["reply", "opt_out", "negative", "appointment", "bounce", "delivery_failure"]);

  function requireText(value, field) {
    if (typeof value !== "string" || !value.trim()) throw new Error(field + "_required");
    return value.trim();
  }

  function requireDate(value, field) {
    if (typeof value !== "string" || !value.trim() || !Number.isFinite(Date.parse(value))) {
      throw new Error(field + "_invalid");
    }
    return value;
  }

  function requireClient(client) {
    if (!client || typeof client.rpc !== "function") throw new Error("supabase_rpc_unavailable");
  }

  function validateAuthorization(input) {
    if (!input || typeof input !== "object") throw new Error("authorization_required");
    requireText(input.workspace_id, "workspace_id");
    requireText(input.lead_id, "lead_id");
    if (input.purpose !== "direct_marketing") throw new Error("authorization_purpose_invalid");
    // The planner uses basis/expires_at; the database contract uses legal_basis/valid_until.
    // Normalize both shapes here so one reviewed authorization can flow into persistence.
    const legalBasis = input.legal_basis || input.basis;
    const validUntil = input.valid_until || input.expires_at || null;
    requireText(legalBasis, "legal_basis");
    requireText(input.evidence_ref, "evidence_ref");
    if (!Array.isArray(input.channels) || !input.channels.length) throw new Error("authorization_channels_required");
    if (input.channels.some(channel => !CHANNELS.includes(channel))) throw new Error("authorization_channel_unsupported");
    if (input.status !== "approved") throw new Error("authorization_not_approved");
    if (input.revoked_at) throw new Error("authorization_revoked");
    requireDate(input.reviewed_at, "authorization_reviewed_at");
    if (validUntil && !Number.isFinite(Date.parse(validUntil))) throw new Error("authorization_valid_until_invalid");
    return { ...input, legal_basis: legalBasis, valid_until: validUntil };
  }

  function validateSequence(input) {
    if (!input || typeof input !== "object") throw new Error("sequence_required");
    if (input.provider_dispatch_enabled !== false) throw new Error("provider_dispatch_must_remain_disabled");
    if (!Array.isArray(input.jobs) || input.jobs.length < 1 || input.jobs.length > 5) throw new Error("sequence_jobs_invalid");
    const first = input.jobs[0];
    const workspaceId = requireText(input.workspace_id || first?.workspace_id, "workspace_id");
    const leadId = requireText(input.lead_id || first?.lead_id, "lead_id");
    const sequenceKey = requireText(input.sequence_key || first?.sequence_key, "sequence_key");
    const keys = new Set();
    const steps = new Set();
    const jobs = input.jobs.map((job, index) => {
      if (!job || job.workspace_id !== workspaceId || job.lead_id !== leadId) throw new Error("sequence_job_scope_mismatch_" + index);
      if (job.sequence_key && job.sequence_key !== sequenceKey) throw new Error("sequence_key_mismatch_" + index);
      requireText(job.idempotency_key, "idempotency_key");
      requireText(job.body, "message_body");
      requireDate(job.scheduled_at, "scheduled_at");
      if (!Number.isInteger(job.sequence_step) || job.sequence_step < 1 || job.sequence_step > 5) throw new Error("sequence_step_invalid_" + index);
      if (steps.has(job.sequence_step)) throw new Error("sequence_duplicate_step");
      steps.add(job.sequence_step);
      if (!CHANNELS.includes(job.channel)) throw new Error("sequence_channel_unsupported_" + index);
      if (keys.has(job.idempotency_key)) throw new Error("sequence_duplicate_idempotency_key");
      keys.add(job.idempotency_key);
      if (job.approval?.approved !== true || !job.approval.approved_by) throw new Error("sequence_message_not_approved_" + index);
      requireDate(job.approval.approved_at, "sequence_approval_timestamp");
      if (job.provider_dispatch_enabled !== undefined && job.provider_dispatch_enabled !== false) throw new Error("provider_dispatch_must_remain_disabled");
      return { ...job, provider_dispatch_enabled: false };
    });
    return { ...input, workspace_id: workspaceId, lead_id: leadId, sequence_key: sequenceKey, conversation_id: input.conversation_id || null, jobs };
  }

  async function call(client, name, args) {
    const result = await client.rpc(name, args);
    if (result && result.error) throw result.error;
    return result ? result.data : null;
  }

  function create(client) {
    requireClient(client);
    return Object.freeze({
      dispatchEnabled: false,
      async saveAuthorization(input) {
        const authorization = validateAuthorization(input);
        // The database RPC must derive reviewed_by from auth.uid(), never from client input.
        const safeAuthorization = {
          workspace_id: authorization.workspace_id,
          lead_id: authorization.lead_id,
          purpose: authorization.purpose,
          legal_basis: authorization.legal_basis,
          channels: authorization.channels.slice(),
          evidence_ref: authorization.evidence_ref,
          status: "approved",
          reviewed_at: authorization.reviewed_at,
          valid_until: authorization.valid_until || null
        };
        return call(client, RPC.saveAuthorization, { p_authorization: safeAuthorization, p_dispatch_enabled: false });
      },
      async revokeAuthorization(input) {
        requireText(input?.workspace_id, "workspace_id");
        requireText(input?.authorization_id, "authorization_id");
        requireText(input?.reason, "reason");
        // The database RPC must derive revoked_by from auth.uid(), never from client input.
        return call(client, RPC.revokeAuthorization, {
          p_workspace_id: input.workspace_id,
          p_authorization_id: input.authorization_id,
          p_reason: input.reason,
          p_dispatch_enabled: false
        });
      },
      async enqueueSequence(input) {
        const sequence = validateSequence(input);
        return call(client, RPC.enqueueSequence, { p_sequence: sequence, p_dispatch_enabled: false });
      },
      async recordInboundEvent(input) {
        requireText(input?.workspace_id, "workspace_id");
        requireText(input?.lead_id, "lead_id");
        requireText(input?.provider, "provider");
        if (input.provider !== "manual") throw new Error("unverified_provider_event_source");
        requireText(input?.provider_event_key, "provider_event_key");
        requireText(input?.event_type, "event_type");
        if (!EVENT_TYPES.includes(input.event_type)) throw new Error("inbound_event_type_unsupported");
        requireDate(input.occurred_at, "inbound_event_occurred_at");
        return call(client, RPC.recordInboundEvent, { p_event: input, p_dispatch_enabled: false });
      },
      async queueSnapshot(input) {
        requireText(input?.workspace_id, "workspace_id");
        requireText(input?.lead_id, "lead_id");
        return call(client, RPC.queueSnapshot, {
          p_workspace_id: input.workspace_id,
          p_lead_id: input.lead_id
        });
      },
      async claimDueJobs() {
        throw new Error("dispatcher_disabled_no_jobs_can_be_claimed");
      },
      async dispatch() {
        throw new Error("provider_dispatch_disabled");
      }
    });
  }

  return Object.freeze({ RPC, CHANNELS, EVENT_TYPES, validateAuthorization, validateSequence, create, dispatchEnabled: false });
});
