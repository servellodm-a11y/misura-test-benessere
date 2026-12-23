import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const scopes = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/gmail.send",
];
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const allowedOrigins = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(value => value.trim().replace(/\/$/, "")).filter(Boolean))];
const previewOriginAllowed = (origin: string) => !productionMode && /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const originAllowed = (origin: string) => productionMode
  ? !!canonicalOrigin && origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
  : (!origin || allowedOrigins.includes(origin) || previewOriginAllowed(origin));
const responseOrigin = (origin: string) => originAllowed(origin) ? (origin || canonicalOrigin || allowedOrigins[0] || "") : (canonicalOrigin && allowedOrigins.includes(canonicalOrigin) ? canonicalOrigin : allowedOrigins[0] || "");
const headers = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status: number, origin: string) => new Response(JSON.stringify(body), {
  status,
  headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin), "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return json({ error: "Origin non autorizzata." }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin) } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, responseOrigin(origin));

  const bearer = req.headers.get("Authorization") ?? "";
  const accessToken = bearer.replace(/^Bearer\s+/i, "");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
  const redirectUri = Deno.env.get("NEXTWAY_GMAIL_SEND_REDIRECT_URI");
  if (!accessToken || !supabaseUrl || !publishableKey || !clientId || !redirectUri) {
    return json({ error: "Collegamento Gmail non configurato. Nessuna autorizzazione è stata avviata." }, 503, responseOrigin(origin) || "");
  }

  let payload: { workspace_id?: string };
  try { payload = await req.json(); } catch { return json({ error: "Richiesta non valida." }, 400, origin || allowed[0] || ""); }
  if (!payload.workspace_id || !/^[0-9a-f-]{36}$/i.test(payload.workspace_id)) {
    return json({ error: "Workspace non valido." }, 400, origin || allowed[0] || "");
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: "Bearer " + accessToken } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(accessToken);
  if (userError || !userData.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin || allowed[0] || "");
  const { data: profile, error: profileError } = await userClient.from("profiles")
    .select("active").eq("id", userData.user.id).maybeSingle();
  if (profileError || profile?.active !== true) {
    return json({ error: "Account NEXTWAY non attivo." }, 403, origin || allowed[0] || "");
  }

  const rawState = new Uint8Array(32);
  crypto.getRandomValues(rawState);
  const state = base64url(rawState);
  const stateHash = await sha256(state);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { data: stateId, error: stateError } = await userClient.rpc("nextway_gmail_create_send_oauth_state", {
    p_workspace_id: payload.workspace_id,
    p_state_sha256: stateHash,
    p_redirect_uri: redirectUri,
    p_requested_scopes: scopes,
    p_expires_at: expiresAt,
  });
  if (stateError || !stateId) {
    return json({ error: "Non è stato possibile autorizzare il workspace per Gmail." }, 403, origin || allowed[0] || "");
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: scopes.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "false",
    state,
  });
  return json({
    authorization_url: "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString(),
    expires_in_seconds: 600,
    scopes,
    dispatch_enabled: false,
  }, 200, origin || allowed[0] || "");
});
