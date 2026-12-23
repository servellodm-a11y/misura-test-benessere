import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))); }
function toBuffer(value: Uint8Array): ArrayBuffer { const out = new ArrayBuffer(value.byteLength); new Uint8Array(out).set(value); return out; }
async function encryptToken(value: string, keyBytes: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", toBuffer(keyBytes), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(value));
  return { ciphertext: b64(new Uint8Array(ciphertext)), iv: b64(iv) };
}
async function appSecretProof(token: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(token))));
}
function resultPage(result: string) {
  const target = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_RETURN_URL") ?? "").trim();
  const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
  const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim();
  const allowedOrigins = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean);
  if (target) {
    try {
      const u = new URL(target);
      const safe = u.protocol === "https:" && (productionMode
        ? Boolean(canonicalOrigin && u.origin === canonicalOrigin && allowedOrigins.includes(u.origin))
        : true);
      if (safe) { u.searchParams.set("instagram_unified", result); return Response.redirect(u.toString(), 303); }
    } catch { /* safe local page */ }
  }
  const labels: Record<string,string> = {
    connected: "Instagram professionale collegato a NEXTWAY.",
    authorization_failed: "Autorizzazione Instagram non completata.",
    authorization_state_invalid: "Richiesta scaduta o non valida. Riprova da NEXTWAY.",
    nextway_account_inactive: "Account NEXTWAY non attivo.",
    server_configuration_missing: "Configurazione Instagram server da completare.",
    token_exchange_failed: "Meta non ha convalidato il codice di autorizzazione.",
    asset_discovery_failed: "Non è stato possibile recuperare gli account Instagram condivisi.",
    connection_storage_failed: "Non è stato possibile salvare il collegamento Instagram."
  };
  const message = labels[result] ?? "Operazione non completata.";
  return new Response("<!doctype html><html lang=\"it\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>NEXTWAY · Instagram</title><body style=\"font:16px system-ui;max-width:640px;margin:12vh auto;padding:24px;color:#172033\"><h1>NEXTWAY · Instagram</h1><p>" + message + "</p><p>Puoi chiudere questa finestra.</p></body></html>", { status: 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
async function graphGet(version: string, path: string, token: string, secret: string) {
  const target = new URL("https://graph.facebook.com/" + version + "/" + path);
  if (target.hostname !== "graph.facebook.com" || target.protocol !== "https:") throw new Error("graph_target_invalid");
  target.searchParams.set("access_token", token);
  target.searchParams.set("appsecret_proof", await appSecretProof(token, secret));
  const response = await fetch(target.toString(), { redirect: "error", signal: AbortSignal.timeout(15000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) throw new Error("graph_request_failed");
  return payload;
}

Deno.serve(async req => {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const params = new URL(req.url).searchParams;
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  if (!state || params.has("error") || !code) return resultPage("authorization_failed");

  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const secretMapRaw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  let defaultSecret = "";
  try { if (secretMapRaw) { const parsed = JSON.parse(secretMapRaw); if (typeof parsed?.default === "string") defaultSecret = parsed.default.trim(); } } catch { console.error("[ig-unified-callback] Invalid Supabase secret-key map"); }
  const service = (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? defaultSecret).trim();
  const appId = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_APP_ID") ?? "").trim();
  const appSecret = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET") ?? "").trim();
  const configId = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID") ?? "").trim();
  const redirectUri = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI") ?? "").trim();
  const encryptionSecret = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY") ?? "").trim();
  const version = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION") ?? "v27.0").trim();
  if (!url || !service || !appId || !appSecret || !configId || !encryptionSecret || !/^v\d+\.0$/.test(version)) return resultPage("server_configuration_missing");
  let keyBytes: Uint8Array;
  try { keyBytes = fromB64(encryptionSecret); } catch { return resultPage("server_configuration_missing"); }
  if (keyBytes.length !== 32) return resultPage("server_configuration_missing");

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const nowIso = new Date().toISOString();
  const { data: stateRow, error: stateError } = await admin.from("nextway_instagram_unified_oauth_states")
    .update({ consumed_at: nowIso }).eq("state_hash", await sha256(state)).is("consumed_at", null)
    .gt("expires_at", nowIso).select("owner_profile_id").maybeSingle();
  if (stateError || !stateRow?.owner_profile_id) return resultPage("authorization_state_invalid");
  const { data: profile, error: profileError } = await admin.from("profiles").select("active").eq("id", stateRow.owner_profile_id).maybeSingle();
  if (profileError || profile?.active !== true) return resultPage("nextway_account_inactive");

  try {
    const exchangeUrl = new URL("https://graph.facebook.com/" + version + "/oauth/access_token");
    exchangeUrl.search = new URLSearchParams({ client_id: appId, client_secret: appSecret, redirect_uri: redirectUri, code }).toString();
    const response = await fetch(exchangeUrl.toString(), { redirect: "error", signal: AbortSignal.timeout(15000) });
    const exchange = await response.json().catch(() => ({}));
    if (!response.ok || typeof exchange.access_token !== "string") return resultPage("token_exchange_failed");
    const accessToken = exchange.access_token as string;

    const me = await graphGet(version, "me?fields=id,client_business_id", accessToken, appSecret);
    if (typeof me.id !== "string" || typeof me.client_business_id !== "string") return resultPage("token_exchange_failed");
    const accounts = await graphGet(version, "me/assigned_instagram_accounts?fields=id,username&limit=100", accessToken, appSecret);
    if (!Array.isArray(accounts.data)) return resultPage("asset_discovery_failed");

    const encrypted = await encryptToken(accessToken, keyBytes);
    const { error: connectionError } = await admin.from("nextway_instagram_unified_connections").upsert({
      owner_profile_id: stateRow.owner_profile_id, app_scoped_user_id: me.id, client_business_id: me.client_business_id,
      config_id: configId, access_token_ciphertext: encrypted.ciphertext, access_token_iv: encrypted.iv, updated_at: new Date().toISOString()
    }, { onConflict: "owner_profile_id" });
    if (connectionError) return resultPage("connection_storage_failed");

    const assets = accounts.data.slice(0, 100).filter((item: Record<string,unknown>) => typeof item.id === "string").map((item: Record<string,unknown>) => ({
      owner_profile_id: stateRow.owner_profile_id, external_id: item.id as string,
      username: typeof item.username === "string" ? item.username.slice(0, 100) : null,
      discovered_at: new Date().toISOString(), updated_at: new Date().toISOString()
    }));
    if (assets.length) {
      const { error } = await admin.from("nextway_instagram_unified_assets").upsert(assets, { onConflict: "owner_profile_id,external_id" });
      if (error) return resultPage("connection_storage_failed");
    }
    const { data: existing, error: existingError } = await admin.from("nextway_instagram_unified_assets").select("id,external_id").eq("owner_profile_id", stateRow.owner_profile_id);
    if (existingError) return resultPage("connection_storage_failed");
    const current = new Set(assets.map((item: Record<string,unknown>) => String(item.external_id)));
    const stale = (existing ?? []).filter((item: Record<string,unknown>) => !current.has(String(item.external_id))).map((item: Record<string,unknown>) => item.id);
    if (stale.length) {
      const { error } = await admin.from("nextway_instagram_unified_assets").delete().eq("owner_profile_id", stateRow.owner_profile_id).in("id", stale);
      if (error) return resultPage("connection_storage_failed");
    }
    return resultPage("connected");
  } catch (error) {
    const code = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 60) : "unknown";
    console.error("[ig-unified-callback] Pipeline failed:", "error_code=" + code);
    return resultPage("asset_discovery_failed");
  }
});
