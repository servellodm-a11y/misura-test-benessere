import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim();
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean))];
const fallbackOrigin = canonicalOrigin || "https://misura-test-benessere.netlify.app";
const previewAllowed = (origin: string) => !productionMode && /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const isAllowedOrigin = (origin: string) => Boolean(origin) && (productionMode
  ? Boolean(canonicalOrigin && origin === canonicalOrigin && allowed.includes(origin))
  : allowed.includes(origin) || origin === fallbackOrigin || previewAllowed(origin));
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || fallbackOrigin, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
async function sha256(value: string) { return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), b => b.toString(16).padStart(2, "0")).join(""); }

Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origin non autorizzata." }, 403, fallbackOrigin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || fallbackOrigin } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);

  const bearer = req.headers.get("Authorization") ?? "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const publishable = (Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "").trim();
  const secretMapRaw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  let defaultSecret = "";
  try { if (secretMapRaw) { const parsed = JSON.parse(secretMapRaw); if (typeof parsed?.default === "string") defaultSecret = parsed.default.trim(); } } catch { console.error("[ig-unified-start] Invalid Supabase secret-key map"); }
  const service = (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? defaultSecret).trim();
  const appId = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_APP_ID") ?? "").trim();
  const configId = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID") ?? "").trim();
  const redirectUri = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI") ?? "").trim();
  const version = (Deno.env.get("NEXTWAY_INSTAGRAM_UNIFIED_API_VERSION") ?? "v27.0").trim();
  if (!token || !url || !publishable || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);
  if (!appId || !configId || !redirectUri || !/^v\d+\.0$/.test(version)) return json({ error: "Configurazione Instagram Unified Login non completata sul server." }, 503, origin);
  try { const redirect = new URL(redirectUri); if (redirect.protocol !== "https:") throw new Error("redirect"); } catch { return json({ error: "Redirect URI Instagram non valido." }, 503, origin); }

  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const state = b64url(crypto.getRandomValues(new Uint8Array(32)));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error: insertError } = await admin.from("nextway_instagram_unified_oauth_states").insert({ state_hash: await sha256(state), owner_profile_id: auth.user.id, expires_at: expiresAt });
  if (insertError) return json({ error: "Impossibile inizializzare l'autorizzazione Instagram." }, 503, origin);

  const params = new URLSearchParams({ client_id: appId, config_id: configId, redirect_uri: redirectUri, response_type: "code", state, display: "popup", prompt: "login" });
  return json({ authorization_url: "https://www.facebook.com/dialog/oauth?" + params.toString(), expires_in_seconds: 600, config_id: configId }, 200, origin);
});
