import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const environment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const production = environment !== "test" && environment !== "development";
const canonical = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim();
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean))];
const fallback = canonical || "https://misura-test-benessere.netlify.app";
const isAllowed = (origin: string) => Boolean(origin) && (production
  ? origin === "https://misura-test-benessere.pages.dev" || Boolean(canonical && origin === canonical && allowed.includes(origin))
  : allowed.includes(origin) || origin === fallback || /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin));
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || fallback, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
function toBuffer(value: Uint8Array): ArrayBuffer { const out = new ArrayBuffer(value.byteLength); new Uint8Array(out).set(value); return out; }
async function decryptToken(ciphertext: string, iv: string, secret: string) {
  const keyBytes = fromB64(secret);
  if (keyBytes.length !== 32) throw new Error("encryption_key_invalid");
  const key = await crypto.subtle.importKey("raw", toBuffer(keyBytes), "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return new TextDecoder().decode(clear);
}
async function appSecretProof(token: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(token)));
  return Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
}
async function subscribe(accountId: string, token: string, secret: string, version: string) {
  const endpoint = new URL("https://graph.facebook.com/" + version + "/" + encodeURIComponent(accountId) + "/subscribed_apps");
  const body = new URLSearchParams({ subscribed_fields: "messages", access_token: token, appsecret_proof: await appSecretProof(token, secret) });
  const response = await fetch(endpoint.toString(), { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body, redirect: "error", signal: AbortSignal.timeout(15000) });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success !== true) {
    const e = payload?.error ?? {};
    throw new Error("meta_" + (typeof e.code === "number" ? e.code : "unknown") + "_" + (typeof e.error_subcode === "number" ? e.error_subcode : "none"));
  }
}
Deno.serve(async req => {
  try {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !isAllowed(origin)) return json({ error: "Origin non autorizzata." }, 403, fallback);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || fallback } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);
  const bearer = req.headers.get("Authorization") ?? "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const publishableKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "";
  let publishable = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? req.headers.get("apikey") ?? "";
  try {
    if (publishableKeysRaw) {
      const keys = JSON.parse(publishableKeysRaw);
      if (typeof keys?.default === "string") publishable = keys.default;
    }
  } catch {
    console.error("[ig-unified-subscribe] Invalid publishable-key map");
  }
  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  if (!token || !url || !publishable) return json({ error: "Sessione o configurazione Supabase non disponibile." }, 503, origin);
  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: contextRows, error: contextError } = await userClient.rpc("nextway_instagram_unified_get_subscription_context");
  if (contextError) {
    console.error("[ig-unified-subscribe] Context RPC failed:", contextError.code ?? "unknown", contextError.message?.slice(0, 120) ?? "");
    return json({ error: "Lettura protetta della connessione Instagram non riuscita.", diagnostic: contextError.code ?? "context_rpc_failed" }, 200, origin);
  }
  const context = Array.isArray(contextRows) ? contextRows[0] : null;
  const connection = context ? { access_token_ciphertext: context.access_token_ciphertext, access_token_iv: context.access_token_iv } : null;
  const assets = context?.external_ids ? context.external_ids.map((external_id: string) => ({ external_id })) : [];
  const encryptionKey = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_TOKEN_ENCRYPTION_KEY") ?? "").trim();
  const appSecret = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_APP_SECRET") ?? "").trim();
  const version = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION") ?? "v27.0").trim();
  let status = "not_configured";
  let subscribed = 0;
  let errorCode: string | null = null;
  try {
    if (!connection?.access_token_ciphertext || !connection.access_token_iv || !encryptionKey || !appSecret || !/^v[0-9]+[.]0$/.test(version)) throw new Error("subscription_configuration_missing");
    const instagramToken = await decryptToken(connection.access_token_ciphertext, connection.access_token_iv, encryptionKey);
    for (const asset of assets ?? []) {
      if (typeof asset.external_id !== "string" || !asset.external_id) continue;
      await subscribe(asset.external_id, instagramToken, appSecret, version);
      subscribed++;
    }
    status = subscribed > 0 ? "active" : "not_configured";
  } catch (error) {
    status = "failed";
    errorCode = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 60) : "unknown";
    console.error("[ig-unified-subscribe] Subscription failed:", errorCode);
  }
  const { error: saveError } = await userClient.rpc("nextway_instagram_unified_save_webhook_status", {
    p_status: status,
    p_subscribed_accounts: subscribed,
    p_error_code: errorCode
  });
  if (saveError) {
    console.error("[ig-unified-subscribe] Status RPC failed:", saveError.code ?? "unknown", saveError.message?.slice(0, 120) ?? "");
    return json({ error: "Stato della ricezione non salvato.", diagnostic: saveError.code ?? "status_rpc_failed" }, 200, origin);
  }
  return json({ status, subscribed_accounts: subscribed, error: errorCode }, 200, origin);
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_ .:-]/g, "_").slice(0, 180) : "unknown_runtime_error";
    console.error("[ig-unified-subscribe] Unhandled request error:", diagnostic);
    return json({ error: "Errore interno nella procedura di attivazione.", diagnostic }, 500, req.headers.get("origin") ?? "");
  }
});
