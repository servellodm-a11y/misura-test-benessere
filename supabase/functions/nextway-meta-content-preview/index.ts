import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const allowedOrigins = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(value => value.trim().replace(/\/$/, "")).filter(Boolean))];
const previewOriginAllowed = (origin: string) => !productionMode && /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const originAllowed = (origin: string) => productionMode
  ? !!canonicalOrigin && origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
  : (!origin || allowedOrigins.includes(origin) || previewOriginAllowed(origin));
const responseOrigin = (origin: string) => originAllowed(origin) ? (origin || canonicalOrigin || allowedOrigins[0] || "") : (canonicalOrigin && allowedOrigins.includes(canonicalOrigin) ? canonicalOrigin : allowedOrigins[0] || "");
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), {
  status,
  headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin), "Content-Type": "application/json", "Cache-Control": "no-store" }
});
const encoder = new TextEncoder();
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(value.byteLength);
  new Uint8Array(copy).set(value);
  return copy;
}
async function decryptToken(ciphertext: string, iv: string, keyBytes: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(iv) }, key, fromB64(ciphertext));
  return new TextDecoder().decode(clear);
}
async function appSecretProof(token: string, secret: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(token))), b => b.toString(16).padStart(2, "0")).join("");
}
function safePermalink(value: unknown) {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !/(^|\.)facebook\.com$|(^|\.)instagram\.com$/i.test(url.hostname)) return null;
    return url.toString();
  } catch { return null; }
}
function safeDate(value: unknown) {
  if (typeof value !== "string" || value.length > 80 || !Number.isFinite(Date.parse(value))) return null;
  return new Date(value).toISOString();
}
function normalizeItems(rows: unknown[], type: string) {
  return rows.slice(0, 25).flatMap((row: any) => {
    if (!row || typeof row !== "object" || typeof row.id !== "string" || row.id.length > 160) return [];
    const text = type === "facebook_page" ? row.message : row.caption;
    const permalink = safePermalink(type === "facebook_page" ? row.permalink_url : row.permalink);
    return [{
      id: row.id,
      text: typeof text === "string" ? text.slice(0, 2400) : "",
      published_at: safeDate(type === "facebook_page" ? row.created_time : row.timestamp),
      permalink,
      media_type: type === "instagram_professional" && typeof row.media_type === "string" ? row.media_type.slice(0, 40) : null,
      username: type === "instagram_professional" && typeof row.username === "string" ? row.username.slice(0, 100) : null
    }];
  });
}

Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return json({ error: "Origin non autorizzata." }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin) } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);

  const bearer = req.headers.get("Authorization") ?? "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const publishable = (Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "").trim();
  const secretMapRaw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  let defaultSecretKey = "";
  try {
    if (secretMapRaw) {
      const parsed = JSON.parse(secretMapRaw);
      if (parsed && typeof parsed.default === "string") defaultSecretKey = parsed.default.trim();
    }
  } catch { console.error("[meta-content-preview] Supabase secret-key map is invalid JSON"); }
  const service = (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? defaultSecretKey).trim();
  if (!token || !url || !publishable || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);

  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 4096) return json({ error: "Richiesta troppo grande." }, 413, origin);
    body = JSON.parse(raw);
  } catch { return json({ error: "Richiesta non valida." }, 400, origin); }
  const assetId = typeof body.asset_id === "string" ? body.asset_id.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(assetId)) return json({ error: "Asset non valido." }, 400, origin);

  const appSecret = (Deno.env.get("NEXTWAY_META_APP_SECRET") ?? "").trim();
  const encryptionSecret = (Deno.env.get("NEXTWAY_META_TOKEN_ENCRYPTION_KEY") ?? "").trim();
  const version = (Deno.env.get("NEXTWAY_META_API_VERSION") ?? "v27.0").trim();
  if (!appSecret || !encryptionSecret || !/^v\d+\.0$/.test(version)) return json({ error: "Configurazione Meta server non completata." }, 503, origin);
  let keyBytes: Uint8Array;
  try { keyBytes = fromB64(encryptionSecret); } catch { return json({ error: "Chiave di cifratura Meta non valida." }, 503, origin); }
  if (keyBytes.length !== 32) return json({ error: "Chiave di cifratura Meta non valida." }, 503, origin);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: asset, error: assetError } = await admin.from("nextway_meta_assets")
    .select("id,asset_type,external_id,name,access_token_ciphertext,access_token_iv")
    .eq("id", assetId).eq("owner_profile_id", auth.user.id).maybeSingle();
  if (assetError || !asset) return json({ error: "Asset Meta non trovato per l'account corrente." }, 404, origin);
  if (asset.asset_type !== "facebook_page" && asset.asset_type !== "instagram_professional") return json({ error: "Tipo di asset non supportato." }, 400, origin);
  if (typeof asset.external_id !== "string" || !/^\d{5,30}$/.test(asset.external_id)) return json({ error: "Identificativo asset non valido." }, 400, origin);

  try {
    const accessToken = await decryptToken(asset.access_token_ciphertext, asset.access_token_iv, keyBytes);
    if (!accessToken || accessToken.length > 8192) throw new Error("stored_token_invalid");
    const fields = asset.asset_type === "facebook_page"
      ? "id,message,created_time,permalink_url"
      : "id,caption,media_type,permalink,timestamp,username";
    const edge = asset.asset_type === "facebook_page" ? "posts" : "media";
    const target = new URL("https://graph.facebook.com/" + version + "/" + asset.external_id + "/" + edge);
    target.searchParams.set("fields", fields);
    target.searchParams.set("limit", "25");
    target.searchParams.set("access_token", accessToken);
    target.searchParams.set("appsecret_proof", await appSecretProof(accessToken, appSecret));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let response: Response;
    try { response = await fetch(target.toString(), { signal: controller.signal, redirect: "error", headers: { Accept: "application/json" } }); }
    finally { clearTimeout(timeout); }
    const length = Number(response.headers.get("content-length") ?? 0);
    if (length > 1_000_000) return json({ error: "Risposta Meta troppo grande." }, 502, origin);
    const raw = await response.text();
    if (raw.length > 1_000_000) return json({ error: "Risposta Meta troppo grande." }, 502, origin);
    let payload: any;
    try { payload = JSON.parse(raw); } catch { return json({ error: "Risposta Meta non valida." }, 502, origin); }
    if (!response.ok || payload?.error) {
      const errorCode = Number(payload?.error?.code);
      console.warn("[meta-content-preview] Graph API rejected read request; code=" + (Number.isFinite(errorCode) ? errorCode : "unknown"));
      return json({ error: "Meta non ha autorizzato la lettura dei contenuti. Verifica permessi e accesso dell'app." }, 502, origin);
    }
    const items = normalizeItems(Array.isArray(payload.data) ? payload.data : [], asset.asset_type);
    return json({
      asset: { id: asset.id, asset_type: asset.asset_type, name: asset.name },
      items,
      count: items.length,
      read_only: true,
      stored: false
    }, 200, origin);
  } catch (error) {
    const code = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 60) : "unknown";
    console.error("[meta-content-preview] Read pipeline failed; error_code=" + code);
    return json({ error: "Non è stato possibile leggere i contenuti Meta. Riprova o verifica il collegamento." }, 502, origin);
  }
});
