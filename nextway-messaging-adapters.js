(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessagingAdapters = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CHANNELS = Object.freeze([
    "email", "whatsapp", "facebook_messenger", "instagram_direct", "linkedin", "sms", "manual"
  ]);
  const INBOUND_EVENT_TYPES = Object.freeze(["reply", "opt_out", "negative", "appointment", "bounce", "delivery_failure"]);

  const PROVIDERS = Object.freeze({
    manual: Object.freeze({
      channel: "manual",
      mode: "operator_assisted",
      implemented: true,
      available: true,
      outbound: "prepare_only",
      inbound: "operator_entered",
      webhook: false,
      requires_account: false,
      requires_credentials: false
    }),
    email: Object.freeze({ channel: "email", mode: "provider_pending", implemented: false, available: false }),
    whatsapp: Object.freeze({ channel: "whatsapp", mode: "provider_pending", implemented: false, available: false }),
    facebook_messenger: Object.freeze({ channel: "facebook_messenger", mode: "provider_pending", implemented: false, available: false }),
    instagram_direct: Object.freeze({ channel: "instagram_direct", mode: "provider_pending", implemented: false, available: false }),
    linkedin: Object.freeze({ channel: "linkedin", mode: "manual_only_pending_review", implemented: false, available: false }),
    sms: Object.freeze({ channel: "sms", mode: "provider_pending", implemented: false, available: false })
  });

  function requireText(value, field) {
    if (typeof value !== "string" || !value.trim()) throw new Error(field + "_required");
    return value.trim();
  }

  function createManualAdapter() {
    return Object.freeze({
      channel: "manual",
      dispatchEnabled: false,
      capabilities() {
        return Object.assign({}, PROVIDERS.manual, {
          can_send: false,
          can_prepare: true,
          can_receive_webhooks: false
        });
      },
      connectivityStatus() {
        return {
          provider: "manual",
          connected: false,
          status: "operator_assisted_no_account_connection",
          credentials_required: false
        };
      },
      prepareOutbound(input) {
        if (!input || typeof input !== "object") throw new Error("message_required");
        const workspaceId = requireText(input.workspace_id, "workspace_id");
        const leadId = requireText(input.lead_id, "lead_id");
        const body = requireText(input.body, "message_body");
        const idempotencyKey = requireText(input.idempotency_key, "idempotency_key");
        const channel = input.channel || "manual";
        if (!CHANNELS.includes(channel)) throw new Error("manual_adapter_channel_mismatch");
        if (input.provider_dispatch_enabled !== false) throw new Error("provider_dispatch_must_remain_disabled");
        return {
          accepted: true,
          status: "draft_ready_for_operator",
          provider: "manual",
          channel,
          workspace_id: workspaceId,
          lead_id: leadId,
          body,
          idempotency_key: idempotencyKey,
          dispatch_attempted: false,
          provider_dispatch_enabled: false,
          sent: false,
          delivered: false
        };
      },
      normalizeInbound(input) {
        if (!input || typeof input !== "object") throw new Error("inbound_event_required");
        const workspaceId = requireText(input.workspace_id, "workspace_id");
        const leadId = requireText(input.lead_id, "lead_id");
        const eventKey = requireText(input.event_key, "event_key");
        const body = requireText(input.body, "inbound_body");
        const channel = input.channel || "manual";
        const eventType = input.event_type || "reply";
        if (!CHANNELS.includes(channel)) throw new Error("manual_adapter_channel_mismatch");
        if (!INBOUND_EVENT_TYPES.includes(eventType)) throw new Error("inbound_event_type_unsupported");
        const occurredAt = requireText(input.occurred_at, "occurred_at");
        if (!Number.isFinite(Date.parse(occurredAt))) throw new Error("occurred_at_invalid");
        return {
          workspace_id: workspaceId,
          lead_id: leadId,
          provider: "manual",
          provider_event_key: eventKey,
          channel,
          event_type: eventType,
          direction: "inbound",
          body,
          occurred_at: occurredAt,
          verification_status: "operator_entered",
          provider_verified: false,
          webhook_verified: false
        };
      },
      recordOutcome() {
        throw new Error("manual_outcome_requires_explicit_operator_workflow");
      },
      async sendApproved() {
        throw new Error("provider_dispatch_disabled");
      }
    });
  }

  function createRegistry(options) {
    const settings = options || {};
    const adapters = new Map();
    if (settings.includeManual !== false) adapters.set("manual", createManualAdapter());

    return Object.freeze({
      dispatchEnabled: false,
      list() {
        return CHANNELS.map(channel => {
          const definition = PROVIDERS[channel];
          const adapter = adapters.get(channel);
          return Object.assign({}, definition, {
            registered: Boolean(adapter),
            can_send: false
          });
        });
      },
      get(channel) {
        if (!CHANNELS.includes(channel)) throw new Error("provider_channel_unsupported");
        const adapter = adapters.get(channel);
        if (!adapter) throw new Error("provider_adapter_unavailable:" + channel);
        return adapter;
      },
      has(channel) {
        return adapters.has(channel);
      }
    });
  }

  return Object.freeze({
    CHANNELS,
    INBOUND_EVENT_TYPES,
    PROVIDERS,
    createManualAdapter,
    createRegistry,
    dispatchEnabled: false
  });
});
