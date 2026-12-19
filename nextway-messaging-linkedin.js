(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.NEXTWAYMessagingLinkedIn = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const SCOPES = Object.freeze(["openid", "profile", "email", "w_member_social"]);
  function status(connection) {
    const value = connection && typeof connection === "object" ? connection : {};
    return Object.freeze({
      provider: "linkedin", connected: value.connected === true,
      token_expires_at: typeof value.token_expires_at === "string" ? value.token_expires_at : "",
      granted_scopes: Array.isArray(value.granted_scopes) ? value.granted_scopes.filter(scope => SCOPES.includes(scope)) : [],
      can_access_identity: value.connected === true, can_read_posts: false, can_send_messages: false,
      can_publish: value.connected === true && value.can_publish === true && Array.isArray(value.granted_scopes) && value.granted_scopes.includes("w_member_social")
    });
  }
  async function invoke(client, functionName, body = {}) {
    if (!client || !client.functions || typeof client.functions.invoke !== "function") throw new Error("Connessione NEXTWAY non disponibile.");
    const { data, error } = await client.functions.invoke(functionName, { body });
    if (error) {
      const detail = data && typeof data.error === "string" ? data.error : error.message;
      throw new Error(detail || "Servizio LinkedIn temporaneamente non disponibile.");
    }
    if (data && typeof data.error === "string") throw new Error(data.error);
    return data || {};
  }
  async function getStatus(client) {
    try { return status(await invoke(client, "nextway-linkedin-oauth-status")); }
    catch (error) { return Object.freeze({ ...status(), unavailable: true, error: String(error.message || error) }); }
  }
  async function startOAuth(client) {
    const result = await invoke(client, "nextway-linkedin-oauth-start");
    const url = typeof result.authorization_url === "string" ? result.authorization_url : "";
    let parsed;
    try { parsed = new URL(url); } catch { throw new Error("LinkedIn non ha restituito un collegamento OAuth valido."); }
    if (parsed.protocol !== "https:" || parsed.hostname !== "www.linkedin.com" || parsed.pathname !== "/oauth/v2/authorization") throw new Error("Collegamento OAuth LinkedIn non sicuro: operazione interrotta.");
    const scopes = (parsed.searchParams.get("scope") || "").split(/\s+/).filter(Boolean);
    if (SCOPES.some(scope => !scopes.includes(scope)) || scopes.some(scope => !SCOPES.includes(scope))) throw new Error("Le autorizzazioni richieste non corrispondono a OpenID Connect e pubblicazione LinkedIn.");
    return parsed.href;
  }
  async function publish(client, text) {
    const content = String(text || "").trim();
    if (!content) throw new Error("Inserisci il testo da pubblicare.");
    if (content.length > 3000) throw new Error("Il testo supera il limite di 3.000 caratteri.");
    return invoke(client, "nextway-linkedin-publish", { text: content, confirm: true });
  }
  function callbackMessage(search) {
    const result = new URLSearchParams(String(search || "")).get("linkedin_oauth");
    const messages = {
      connected: "LinkedIn collegato correttamente a NEXTWAY tramite OpenID Connect.",
      authorization_failed: "Autorizzazione LinkedIn non completata.",
      authorization_state_invalid: "Richiesta LinkedIn scaduta o non valida. Riprova il collegamento.",
      nextway_account_inactive: "Account NEXTWAY non attivo: collegamento LinkedIn non completato.",
      server_configuration_missing: "Configurazione server LinkedIn incompleta. Il collegamento non è stato attivato.",
      linkedin_token_exchange_failed: "LinkedIn non ha completato lo scambio di autorizzazione.",
      linkedin_identity_invalid: "Non è stato possibile verificare l’identità LinkedIn.",
      connection_storage_failed: "Identità verificata, ma salvataggio protetto del collegamento non riuscito."
    };
    return result ? { result, message: messages[result] || "Esito del collegamento LinkedIn: " + result } : null;
  }
  return Object.freeze({ SCOPES, status, getStatus, startOAuth, publish, callbackMessage });
});
