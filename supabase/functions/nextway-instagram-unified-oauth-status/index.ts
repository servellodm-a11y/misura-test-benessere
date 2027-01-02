import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
function toBuffer(value: Uint8Array): ArrayBuffer { const out = new ArrayBuffer(value.byteLength); new Uint8Array(out).set(value); return out; }
function fromB64(value: string) { return Uint8Array.from(atob(value), c => c.charCodeAt(0)); }
async function decryptToken(ciphertext: string, iv: string, secret: string) {
  const keyBytes = fromB64(secret);
  if (keyBytes.length !== 32) throw new Error("encryption_key_invalid");
  const key = await crypto.subtle.importKey("raw", toBuffer(keyBytes), "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return new TextDecoder().decode(clear);
}
async function appSecretProof(token: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(token)));
  return Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
}
async function subscribeInstagramMessages(accountId: string, accessToken: string, appSecret: string, version: string) {
  const url = new URL("https://graph.facebook.com/" + version + "/" + encodeURIComponent(accountId) + "/subscribed_apps");
  const body = new URLSearchParams({ subscribed_fields: "messages", access_token: accessToken, appsecret_proof: await appSecretProof(accessToken, appSecret) });
  const response = await fetch(url.toString(), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, redirect: "error", signal: AbortSignal.timeout(15000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success !== true) {
    const metaError = payload?.error ?? {};
    const code = typeof metaError.code === "number" ? metaError.code : "unknown";
    const subcode = typeof metaError.error_subcode === "number" ? metaError.error_subcode : "none";
    const type = typeof metaError.type === "string" ? metaError.type.slice(0, 60) : "unknown";
    const message = typeof metaError.message === "string" ? metaError.message.replace(/[^A-Za-z0-9 _.-]/g, "").slice(0, 140) : "no_message";
    throw new Error("meta_graph_error_" + code + "_" + subcode + "_" + type + "_" + message);
  }
  return true;
}

const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim();
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean))];
const fallbackOrigin = canonicalOrigin || "https://misura-test-benessere.netlify.app";
const previewAllowed = (origin: string) => !productionMode && /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const isAllowedOrigin = (origin: string) => Boolean(origin) && (productionMode
  ? origin === "https://misura-test-benessere.pages.dev" || Boolean(canonicalOrigin && origin === canonicalOrigin && allowed.includes(origin))
  : allowed.includes(origin) || origin === fallbackOrigin || previewAllowed(origin));
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || fallbackOrigin, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origin non autorizzata." }, 403, fallbackOrigin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || fallbackOrigin } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\\s+/i, "");
  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const publishable = (Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "").trim();
  const secretMapRaw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  let defaultSecret = "";
  try { if (secretMapRaw) { const parsed = JSON.parse(secretMapRaw); if (typeof parsed?.default === "string") defaultSecret = parsed.default.trim(); } } catch { console.error("[ig-unified-status] Invalid Supabase secret-key map"); }
  const service = (defaultSecret || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") || "").trim();
  const missingConfig = [!token ? "Authorization token" : "", !url ? "SUPABASE_URL" : "", !publishable ? "SUPABASE_PUBLISHABLE_KEY/SUPABASE_ANON_KEY" : "", !service ? "NEXTWAY_SERVICE_ROLE_KEY/SUPABASE_SERVICE_ROLE_KEY" : ""].filter(Boolean);
  if (missingConfig.length) { console.error("[ig-unified-status] Missing configuration:", missingConfig.join(", ")); return json({ error: "Configurazione NEXTWAY incompleta.", missing: missingConfig }, 503, origin); }
  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: connection, error: connectionError }, { data: assets, error: assetsError }] = await Promise.all([
    admin.from("nextway_instagram_unified_connections").select("client_business_id,config_id,connected_at,updated_at,access_token_ciphertext,access_token_iv").eq("owner_profile_id", auth.user.id).maybeSingle(),
    admin.from("nextway_instagram_unified_assets").select("external_id,username,discovered_at,updated_at").eq("owner_profile_id", auth.user.id).order("username")
  ]);
  if (connectionError || assetsError) return json({ error: "Stato del collegamento Instagram non disponibile." }, 503, origin);
  let webhookSubscription: { status: "active" | "not_configured" | "failed"; subscribed_accounts: number; error?: string } = { status: "not_configured", subscribed_accounts: 0 };
  if (connection && Array.isArray(assets) && assets.length) {
    const encryptionKey = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY") ?? "").trim();
    const appSecret = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET") ?? "").trim();
    const version = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION") ?? "v27.0").trim();
    try {
      if (!connection.access_token_ciphertext || !connection.access_token_iv || !encryptionKey || !appSecret || !/^v[0-9]+[.]0$/.test(version)) throw new Error("subscription_configuration_missing");
      const accessToken = await decryptToken(connection.access_token_ciphertext, connection.access_token_iv, encryptionKey);
      let subscribed = 0;
      for (const asset of assets) {
        if (typeof asset.external_id !== "string" || !asset.external_id) continue;
        await subscribeInstagramMessages(asset.external_id, accessToken, appSecret, version);
        subscribed++;
      }
      webhookSubscription = { status: subscribed > 0 ? "active" : "not_configured", subscribed_accounts: subscribed };
      console.info("[ig-unified-status] Instagram message webhook subscription confirmed for accounts:", subscribed);
    } catch (error) {
      const code = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 60) : "unknown";
      console.error("[ig-unified-status] Webhook subscription failed:", "error_code=" + code);
      webhookSubscription = { status: "failed", subscribed_accounts: 0, error: code };
    }
  }
  return json({ connected: Boolean(connection), client_business_id: connection?.client_business_id ?? null, config_id: connection?.config_id ?? null, connected_at: connection?.connected_at ?? null, updated_at: connection?.updated_at ?? null, assets: assets ?? [], webhook_subscription: webhookSubscription }, 200, origin);
});
