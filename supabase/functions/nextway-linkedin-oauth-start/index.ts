import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean))];
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || "", "Content-Type": "application/json" } });
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))); }

Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  const previewOriginAllowed = /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
  if (origin && !allowed.includes(origin) && !previewOriginAllowed) return json({ error: "Origin non autorizzata." }, 403, allowed[0]);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || "" } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);

  const bearer = req.headers.get("Authorization") ?? "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY");
  const clientId = Deno.env.get("NEXTWAY_LINKEDIN_CLIENT_ID");
  const redirectUri = Deno.env.get("NEXTWAY_LINKEDIN_REDIRECT_URI");
  if (!token || !url || !key || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);
  if (!clientId || !redirectUri) return json({ error: "Configurazione LinkedIn non completata sul server." }, 503, origin);

  const userClient = createClient(url, key, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const stateBytes = crypto.getRandomValues(new Uint8Array(32));
  const nonceBytes = crypto.getRandomValues(new Uint8Array(32));
  const state = b64url(stateBytes);
  const nonce = b64url(nonceBytes);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error: insertError } = await admin.from("nextway_linkedin_oauth_states").insert({
    state_hash: await sha256(state), nonce_hash: await sha256(nonce), owner_profile_id: auth.user.id, expires_at: expiresAt
  });
  if (insertError) return json({ error: "Impossibile inizializzare l'autorizzazione LinkedIn." }, 503, origin);

  const params = new URLSearchParams({
    response_type: "code", client_id: clientId, redirect_uri: redirectUri,
    scope: "openid profile email", state, nonce
  });
  return json({
    authorization_url: "https://www.linkedin.com/oauth/v2/authorization?" + params.toString(),
    expires_in_seconds: 600, scopes: ["openid", "profile", "email"]
  }, 200, origin);
});
