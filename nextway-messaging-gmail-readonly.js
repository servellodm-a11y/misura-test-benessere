(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessagingGmailReadOnly = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";

  function status(connection) {
    const value = connection && typeof connection === "object" ? connection : {};
    return Object.freeze({
      provider: "gmail",
      mode: value.connected === true ? "oauth_connected_read_only" : "oauth_pending_read_only",
      connected: value.connected === true,
      email: typeof value.email === "string" ? value.email : "",
      can_read: value.can_read === true,
      can_create_drafts: false,
      can_send: false,
      scopes_required_for_future_connection: [SCOPE],
      configuration: value.configuration && typeof value.configuration === "object"
        ? { ready: value.configuration.ready === true, missing: Array.isArray(value.configuration.missing) ? value.configuration.missing.filter(x => typeof x === "string") : [] }
        : null
    });
  }

  async function invoke(client, functionName, body) {
    if (!client || !client.functions || typeof client.functions.invoke !== "function") {
      throw new Error("Connessione NEXTWAY non disponibile.");
    }
    const { data, error } = await client.functions.invoke(functionName, { body: body || {} });
    if (error) {
      let payload = data && typeof data === "object" ? data : null;
      const response = error && error.context;
      if (!payload && response && typeof response.clone === "function") {
        try {
          const parsed = await response.clone().json();
          if (parsed && typeof parsed === "object") payload = parsed;
        } catch { /* The response may not contain JSON. */ }
      }
      const detail = payload && typeof payload.error === "string" ? payload.error : error.message;
      const enriched = new Error(detail || "Servizio Gmail temporaneamente non disponibile.");
      enriched.payload = payload;
      throw enriched;
    }
    if (data && typeof data.error === "string") throw new Error(data.error);
    return data || {};
  }

  async function getStatus(client) {
    try {
      const result = await invoke(client, "nextway-gmail-read", { status_only: true });
      return status(result);
    } catch (error) {
      const payload = error && error.payload && typeof error.payload === "object" ? error.payload : {};
      const missing = Array.isArray(payload.missing_configuration)
        ? payload.missing_configuration.filter(x => typeof x === "string")
        : [];
      const invalid = Array.isArray(payload.invalid_configuration)
        ? payload.invalid_configuration.filter(x => typeof x === "string").map(x => x + " (non valida)")
        : [];
      if (missing.length || invalid.length) {
        return status({ connected: false, configuration: { ready: false, missing: [...missing, ...invalid] } });
      }
      return Object.freeze({ ...status(), unavailable: true, error: String(error.message || error) });
    }
  }

  async function startOAuth(client) {
    const result = await invoke(client, "nextway-gmail-oauth-start", {});
    const url = typeof result.authorization_url === "string" ? result.authorization_url : "";
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error("Google non ha restituito un collegamento OAuth valido."); }
    if (parsed.protocol !== "https:" || parsed.hostname !== "accounts.google.com" || parsed.pathname !== "/o/oauth2/v2/auth") {
      throw new Error("Collegamento OAuth Google non sicuro: operazione interrotta.");
    }
    if (result.scopes && (!Array.isArray(result.scopes) || result.scopes.length !== 1 || result.scopes[0] !== SCOPE)) {
      throw new Error("Le autorizzazioni richieste non corrispondono alla sola lettura Gmail.");
    }
    return parsed.href;
  }

  async function listThreads(client, options) {
    const input = options && typeof options === "object" ? options : {};
    const result = await invoke(client, "nextway-gmail-read", {
      max_results: Math.min(30, Math.max(1, Number(input.max_results) || 15)),
      query: typeof input.query === "string" ? input.query.slice(0, 300) : ""
    });
    if (result.connected !== true || result.can_read !== true || !Array.isArray(result.threads)) {
      throw new Error("Account Gmail non collegato o lettura non disponibile.");
    }
    return { email: String(result.email || ""), threads: result.threads.slice(0, 30) };
  }

  function callbackMessage(search) {
    const params = new URLSearchParams(String(search || ""));
    const result = params.get("gmail_oauth");
    const messages = {
      connected_read_only: "Gmail collegato correttamente. La lettura è limitata alla sola consultazione.",
      authorization_failed: "Autorizzazione Gmail non completata.",
      authorization_state_invalid: "Richiesta OAuth scaduta o non valida. Riprova il collegamento.",
      nextway_account_inactive: "Account NEXTWAY non attivo: collegamento Gmail non completato.",
      server_configuration_missing: "Configurazione server Gmail incompleta. Il collegamento non è stato attivato.",
      server_configuration_invalid: "Configurazione di sicurezza Gmail non valida.",
      google_token_exchange_failed: "Google non ha concesso esclusivamente l'autorizzazione Gmail in sola lettura.",
      gmail_profile_unavailable: "Non è stato possibile verificare l'account Gmail autorizzato.",
      connection_storage_failed: "Autorizzazione Google riuscita, ma salvataggio protetto non riuscito."
    };
    return result ? { result, message: messages[result] || "Esito del collegamento Gmail: " + result } : null;
  }

  return Object.freeze({ SCOPE, status, getStatus, startOAuth, listThreads, callbackMessage });
});
