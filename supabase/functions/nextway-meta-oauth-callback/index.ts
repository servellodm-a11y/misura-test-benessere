import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))); }
function toArrayBuffer(value: Uint8Array): ArrayBuffer { const copy = new ArrayBuffer(value.byteLength); new Uint8Array(copy).set(value); return copy; }
async function encryptToken(value: string, keyBytes: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(value));
  return { ciphertext: b64(new Uint8Array(ciphertext)), iv: b64(iv) };
}
async function appSecretProof(token: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(token))));
}
function resultPage(result: string) {
  const target = (Deno.env.get("NEXTWAY_META_RETURN_URL") ?? "").trim();
  const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
  const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim();
  const allowedOrigins = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean);
  if (target) {
    try {
      const url = new URL(target);
      const safe = url.protocol === "https:" && (productionMode
        ? Boolean(canonicalOrigin && url.origin === canonicalOrigin && allowedOrigins.includes(url.origin))
        : true);
      if (safe) { url.searchParams.set("meta_oauth", result); return Response.redirect(url.toString(), 303); }
    } catch { /* use safe local result page */ }
  }
  const labels: Record<string, string> = {
    connected: "Collegamento Meta completato. Sono state registrate soltanto le Pagine gestite e gli account Instagram professionali collegati.",
    authorization_failed: "Autorizzazione Meta non completata.",
    authorization_state_invalid: "Richiesta scaduta o non valida. Riprova da NEXTWAY.",
    nextway_account_inactive: "Account NEXTWAY non attivo.",
    server_configuration_missing: "Configurazione Meta server da completare.",
    token_exchange_failed: "Meta non ha convalidato il codice di autorizzazione.",
    asset_discovery_failed: "Non è stato possibile recuperare gli asset gestiti autorizzati.",
    connection_storage_failed: "Non è stato possibile salvare il collegamento Meta."
  };
  const message = labels[result] ?? "Operazione non completata.";
  const html = "<!doctype html><html lang=\"it\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>NEXTWAY · Meta</title></head><body style=\"font:16px system-ui;max-width:640px;margin:12vh auto;padding:24px;color:#172033\"><h1>NEXTWAY · Meta</h1><p>" + message + "</p><p>Puoi chiudere questa finestra.</p></body></html>";
  return new Response(html, { status: 200, headers: { "content-type": "text/html; charset=UTF-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
async function graphGet(version: string, path: string, token: string, appSecret: string) {
  const target = new URL("https://graph.facebook.com/" + version + "/" + path);
  if (target.hostname !== "graph.facebook.com" || target.protocol !== "https:") throw new Error("meta_graph_target_invalid");
  target.searchParams.set("access_token", token);
  target.searchParams.set("appsecret_proof", await appSecretProof(token, appSecret));
  const response = await fetch(target.toString());
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.error) throw new Error("meta_graph_request_failed");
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
  let defaultSecretKey = "";
  try { if (secretMapRaw) { const parsed = JSON.parse(secretMapRaw); if (parsed && typeof parsed.default === "string") defaultSecretKey = parsed.default.trim(); } }
  catch { console.error("[meta-oauth] Supabase secret-key map is invalid JSON"); }
  const service = (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? defaultSecretKey).trim();
  const appId = (Deno.env.get("NEXTWAY_META_APP_ID") ?? "").trim();
  const appSecret = (Deno.env.get("NEXTWAY_META_APP_SECRET") ?? "").trim();
  const redirectUri = (Deno.env.get("NEXTWAY_META_REDIRECT_URI") ?? "").trim();
  const encryptionSecret = (Deno.env.get("NEXTWAY_META_TOKEN_ENCRYPTION_KEY") ?? "").trim();
  const version = (Deno.env.get("NEXTWAY_META_API_VERSION") ?? "v27.0").trim();
  if (!url || !service || !appId || !appSecret || !redirectUri || !encryptionSecret || !/^v\d+\.0$/.test(version)) {
    console.error("[meta-oauth] Required server configuration is incomplete");
    return resultPage("server_configuration_missing");
  }
  let keyBytes: Uint8Array;
  try { keyBytes = fromB64(encryptionSecret); } catch { return resultPage("server_configuration_missing"); }
  if (keyBytes.length !== 32) return resultPage("server_configuration_missing");

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const nowIso = new Date().toISOString();
  const { data: stateRow, error: stateError } = await admin.from("nextway_meta_oauth_states")
    .update({ consumed_at: nowIso }).eq("state_hash", await sha256(state)).is("consumed_at", null)
    .gt("expires_at", nowIso).select("owner_profile_id").maybeSingle();
  if (stateError || !stateRow?.owner_profile_id) return resultPage("authorization_state_invalid");
  const { data: profile, error: profileError } = await admin.from("profiles").select("active").eq("id", stateRow.owner_profile_id).maybeSingle();
  if (profileError || profile?.active !== true) return resultPage("nextway_account_inactive");

  try {
    const shortResponse = await fetch("https://graph.facebook.com/" + version + "/oauth/access_token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: appId, client_secret: appSecret, redirect_uri: redirectUri, code })
    });
    const shortToken = await shortResponse.json().catch(() => ({}));
    if (!shortResponse.ok || typeof shortToken.access_token !== "string") return resultPage("token_exchange_failed");

    const longResponse = await fetch("https://graph.facebook.com/" + version + "/oauth/access_token?" + new URLSearchParams({
      grant_type: "fb_exchange_token", client_id: appId, client_secret: appSecret, fb_exchange_token: shortToken.access_token
    }).toString());
    const longToken = await longResponse.json().catch(() => ({}));
    if (!longResponse.ok || typeof longToken.access_token !== "string") return resultPage("token_exchange_failed");
    const userToken = longToken.access_token as string;

    const me = await graphGet(version, "me?fields=id,name", userToken, appSecret);
    if (typeof me.id !== "string" || !me.id) return resultPage("token_exchange_failed");
    const permissionPayload = await graphGet(version, "me/permissions", userToken, appSecret);
    const grantedScopes = Array.isArray(permissionPayload.data)
      ? permissionPayload.data.filter((row: Record<string, unknown>) => row.status === "granted" && typeof row.permission === "string").map((row: Record<string, unknown>) => row.permission as string)
      : [];
    const pages = await graphGet(version, "me/accounts?fields=id,name,access_token,tasks,instagram_business_account{id,username}&limit=100", userToken, appSecret);
    if (!Array.isArray(pages.data)) return resultPage("asset_discovery_failed");

    const encryptedUser = await encryptToken(userToken, keyBytes);
    const { error: connectionError } = await admin.from("nextway_meta_connections").upsert({
      owner_profile_id: stateRow.owner_profile_id,
      meta_user_id: me.id,
      display_name: typeof me.name === "string" ? me.name.slice(0, 200) : null,
      access_token_ciphertext: encryptedUser.ciphertext,
      access_token_iv: encryptedUser.iv,
      token_expires_at: Number.isFinite(longToken.expires_in) ? new Date(Date.now() + longToken.expires_in * 1000).toISOString() : null,
      granted_scopes: grantedScopes,
      updated_at: new Date().toISOString()
    }, { onConflict: "owner_profile_id" });
    if (connectionError) return resultPage("connection_storage_failed");

    const assets: Record<string, unknown>[] = [];
    for (const page of pages.data.slice(0, 100)) {
      if (typeof page.id !== "string" || typeof page.access_token !== "string" || typeof page.name !== "string") continue;
      const encryptedPage = await encryptToken(page.access_token, keyBytes);
      const tasks = Array.isArray(page.tasks) ? page.tasks.filter((task: unknown) => typeof task === "string").slice(0, 20) : [];
      assets.push({
        owner_profile_id: stateRow.owner_profile_id, asset_type: "facebook_page", external_id: page.id,
        name: page.name.slice(0, 200), page_tasks: tasks, access_token_ciphertext: encryptedPage.ciphertext,
        access_token_iv: encryptedPage.iv, discovered_at: new Date().toISOString(), updated_at: new Date().toISOString()
      });
      const instagram = page.instagram_business_account;
      if (instagram && typeof instagram.id === "string") {
        assets.push({
          owner_profile_id: stateRow.owner_profile_id, asset_type: "instagram_professional", external_id: instagram.id,
          name: typeof instagram.username === "string" && instagram.username ? instagram.username.slice(0, 200) : page.name.slice(0, 200),
          username: typeof instagram.username === "string" ? instagram.username.slice(0, 100) : null,
          parent_page_id: page.id, page_tasks: tasks, access_token_ciphertext: encryptedPage.ciphertext,
          access_token_iv: encryptedPage.iv, discovered_at: new Date().toISOString(), updated_at: new Date().toISOString()
        });
      }
    }
    if (assets.length) {
      const { error: assetsError } = await admin.from("nextway_meta_assets")
        .upsert(assets, { onConflict: "owner_profile_id,asset_type,external_id" });
      if (assetsError) return resultPage("connection_storage_failed");
    }
    const { data: existingAssets, error: existingError } = await admin.from("nextway_meta_assets")
      .select("id,asset_type,external_id").eq("owner_profile_id", stateRow.owner_profile_id);
    if (existingError) return resultPage("connection_storage_failed");
    const currentKeys = new Set(assets.map(asset => String(asset.asset_type) + ":" + String(asset.external_id)));
    const staleIds = (existingAssets ?? []).filter(asset => !currentKeys.has(String(asset.asset_type) + ":" + String(asset.external_id))).map(asset => asset.id);
    if (staleIds.length) {
      const { error: staleError } = await admin.from("nextway_meta_assets").delete().eq("owner_profile_id", stateRow.owner_profile_id).in("id", staleIds);
      if (staleError) return resultPage("connection_storage_failed");
    }
    return resultPage("connected");
  } catch (error) {
    const code = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 60) : "unknown";
    console.error("[meta-oauth] Connection pipeline failed:", "error_code=" + code);
    return resultPage("asset_discovery_failed");
  }
});
