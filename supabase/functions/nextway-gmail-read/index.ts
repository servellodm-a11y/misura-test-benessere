import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim().replace(/\/$/, "")).filter(Boolean))];
const previewOriginAllowed = (origin: string) => /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const officialOrigin = "https://misura-test-benessere.pages.dev";
const originAllowed = (origin: string) => productionMode
  ? origin === officialOrigin || (!!canonicalOrigin && origin === canonicalOrigin && allowed.includes(canonicalOrigin))
  : (!origin || allowed.includes(origin) || previewOriginAllowed(origin));
const responseOrigin = (origin: string) => originAllowed(origin) ? (origin || canonicalOrigin || officialOrigin || allowed[0] || "") : (canonicalOrigin && allowed.includes(canonicalOrigin) ? canonicalOrigin : allowed[0] || "");
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin), "Content-Type": "application/json" } });
function toArrayBuffer(value: Uint8Array): ArrayBuffer { const copy = new ArrayBuffer(value.byteLength); new Uint8Array(copy).set(value); return copy; }
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
async function decryptToken(ciphertext: string, iv: string, keyBytes: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return new TextDecoder().decode(clear);
}
async function encryptToken(value: string, keyBytes: Uint8Array) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), "AES-GCM", false, ["encrypt"]);
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(value));
  return { ciphertext: b64(new Uint8Array(encrypted)), iv: b64(iv) };
}
Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return json({ error: "Origin non autorizzata." }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin) } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);
  const bearer = req.headers.get("Authorization") ?? "", token = bearer.replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  const service = (() => {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  try {
    const keys = raw ? JSON.parse(raw) : {};
    if (typeof keys.default === "string" && keys.default.trim()) return keys.default.trim();
  } catch {
    console.error("[gmail-read] SUPABASE_SECRET_KEYS is present but is not valid JSON");
  }
  return (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
})(), secret = Deno.env.get("NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY");
  const missingBase = [!token ? "Authorization bearer" : null, !url ? "SUPABASE_URL" : null, !key ? "SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY)" : null, !service ? "SUPABASE_SERVICE_ROLE_KEY (fallback server-side)" : null].filter(Boolean);
  if (missingBase.length) return json({ error: "Configurazione Gmail non disponibile.", missing_configuration: missingBase }, 503, origin);
  const userClient = createClient(url!, key!, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);
  const admin = createClient(url!, service!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: connection, error: connectionError } = await admin.from("nextway_gmail_connections").select("*").eq("owner_profile_id", auth.user.id).maybeSingle();
  if (connectionError) return json({ error: "Lettura connessione Gmail non disponibile." }, 503, origin);
  if (!connection) {
    const required = [
      ["NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY", secret],
      ["GOOGLE_OAUTH_CLIENT_ID", Deno.env.get("GOOGLE_OAUTH_CLIENT_ID")],
      ["GOOGLE_OAUTH_CLIENT_SECRET", Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET")],
      ["NEXTWAY_GMAIL_REDIRECT_URI", Deno.env.get("NEXTWAY_GMAIL_REDIRECT_URI")]
    ];
    const missing = required.filter(([, value]) => !value).map(([name]) => name);
    return json({
      connected: false, can_read: false, can_send: false, can_create_drafts: false,
      configuration: { ready: missing.length === 0, missing }
    }, 200, origin);
  }
  if (!secret) return json({ error: "Configurazione cifratura non disponibile.", missing_configuration: ["NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY"] }, 503, origin);
  let keyBytes: Uint8Array;
  try { keyBytes = fromB64(secret); } catch { return json({ error: "Configurazione cifratura non valida." }, 503, origin); }
  if (keyBytes.length !== 32) return json({ error: "Configurazione cifratura non valida.", invalid_configuration: ["NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY"] }, 503, origin);
  const body = await req.json().catch(() => ({}));
  if (body.status_only === true) return json({ connected: true, email: connection.google_email, can_read: true, can_send: false, can_create_drafts: false }, 200, origin);
  const { data: leadContacts, error: contactsError } = await admin.from("nextway_contact_points")
    .select("normalized_value").eq("owner_profile_id", auth.user.id)
    .eq("contact_type", "email").eq("verification_status", "verified").not("lead_id", "is", null).limit(100);
  if (contactsError) return json({ error: "Registro recapiti verificati non disponibile: lettura Gmail bloccata." }, 503, origin);
  const contactEmails = [...new Set((leadContacts || []).map((row: Record<string, unknown>) => String(row.normalized_value || "").trim().toLowerCase()).filter((email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))];
  if (!contactEmails.length) return json({ connected: true, email: connection.google_email, can_read: true, can_send: false, can_create_drafts: false, threads: [], filter: "lead_contacts_only", reason: "Nessun indirizzo email confermato nei Lead: nessuna ricerca Gmail eseguita.", registered_contacts: 0 }, 200, origin);
  try {
    let accessToken = await decryptToken(connection.access_token_ciphertext, connection.access_token_iv, keyBytes);
    let refreshToken = await decryptToken(connection.refresh_token_ciphertext, connection.refresh_token_iv, keyBytes);
    if (new Date(connection.token_expires_at).getTime() <= Date.now() + 60_000) {
      const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID"), clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
      if (!clientId || !clientSecret) return json({ error: "Rinnovo OAuth non configurato." }, 503, origin);
      const refreshed = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, grant_type: "refresh_token" })
      });
      const result = await refreshed.json();
      if (!refreshed.ok || typeof result.access_token !== "string" || typeof result.expires_in !== "number") {
        return json({ error: "Autorizzazione Gmail scaduta: occorre ricollegare l'account." }, 401, origin);
      }
      accessToken = result.access_token;
      const access = await encryptToken(accessToken, keyBytes);
      const refresh = typeof result.refresh_token === "string" ? await encryptToken(result.refresh_token, keyBytes) : null;
      const { error: updateError } = await admin.from("nextway_gmail_connections").update({
        access_token_ciphertext: access.ciphertext, access_token_iv: access.iv,
        ...(refresh ? { refresh_token_ciphertext: refresh.ciphertext, refresh_token_iv: refresh.iv } : {}),
        token_expires_at: new Date(Date.now() + result.expires_in * 1000).toISOString(),
        updated_at: new Date().toISOString()
      }).eq("owner_profile_id", auth.user.id);
      if (updateError) return json({ error: "Impossibile aggiornare la sessione Gmail." }, 503, origin);
    }
    const maxResults = Math.min(30, Math.max(1, Number.isInteger(body.max_results) ? body.max_results : 15));
    // Gmail's server-side search is restricted to sender addresses manually registered on Leads.
    const gmailQuery = "from:{" + contactEmails.join(" ") + "}";
    const params = new URLSearchParams({ maxResults: String(maxResults), q: gmailQuery });
    const listResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/threads?" + params, { headers: { Authorization: "Bearer " + accessToken } });
    const list = await listResponse.json();
    if (!listResponse.ok) return json({ error: "Lettura Gmail non riuscita." }, listResponse.status === 401 ? 401 : 502, origin);
    const threads = Array.isArray(list.threads) ? list.threads : [];
    const output = await Promise.all(threads.map(async (item: Record<string, unknown>) => {
      if (typeof item.id !== "string") return null;
      const response = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/threads/" + encodeURIComponent(item.id) + "?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date", { headers: { Authorization: "Bearer " + accessToken } });
      if (!response.ok) return null;
      const thread = await response.json();
      const messages = Array.isArray(thread.messages) ? thread.messages : [];
      const getHeaders = (message: Record<string, any>) => Array.isArray(message.payload?.headers) ? message.payload.headers : [];
      const headerValue = (message: Record<string, any>, name: string) => getHeaders(message).find((h: Record<string, unknown>) => String(h.name).toLowerCase() === name.toLowerCase())?.value ?? "";
      const senderEmail = (value: unknown) => {
        const match = String(value || "").match(/<([^<>\s]+@[^<>\s]+)>|([^\s<>]+@[^\s<>]+)/);
        return String(match?.[1] || match?.[2] || "").trim().toLowerCase();
      };
      // Only inbound messages from an explicitly registered Lead address qualify.
      const inbound = messages.filter((message: Record<string, any>) => contactEmails.includes(senderEmail(headerValue(message, "From"))));
      if (!inbound.length) return null;
      const last = inbound[inbound.length - 1];
      return {
        thread_id: item.id,
        message_count: messages.length,
        matched_contact: senderEmail(headerValue(last, "From")),
        subject: String(headerValue(last, "Subject")).slice(0, 300),
        from: String(headerValue(last, "From")).slice(0, 300),
        to: String(headerValue(last, "To")).slice(0, 300),
        date: String(headerValue(last, "Date")).slice(0, 100),
        snippet: String(last.snippet ?? "").slice(0, 500)
      };
    }));
    return json({ connected: true, email: connection.google_email, can_read: true, can_send: false, can_create_drafts: false, threads: output.filter(Boolean), filter: "lead_contacts_only", registered_contacts: contactEmails.length }, 200, origin);
  } catch {
    return json({ error: "Errore durante la lettura protetta di Gmail." }, 502, origin);
  }
});
