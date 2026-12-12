(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessagingGmailReadOnly = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const OAUTH_SCOPES = Object.freeze(["https://www.googleapis.com/auth/gmail.readonly"]);

  function status() {
    return Object.freeze({
      provider: "gmail",
      mode: "oauth_pending_read_only",
      connected: false,
      oauth_authorized: false,
      can_read: false,
      can_create_drafts: false,
      can_send: false,
      token_storage_enabled: false,
      scopes_required_for_future_connection: OAUTH_SCOPES.slice()
    });
  }

  function createAdapter() {
    return Object.freeze({
      provider: "gmail",
      dispatchEnabled: false,
      status,
      async listMessages() {
        throw new Error("gmail_account_not_connected_oauth_authorization_required");
      },
      async sendMessage() {
        throw new Error("gmail_read_only_adapter_send_not_supported");
      },
      async createDraft() {
        throw new Error("gmail_read_only_adapter_draft_write_not_supported");
      }
    });
  }

  return Object.freeze({ OAUTH_SCOPES, status, createAdapter });
});
