import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean))];
const productionOrigin = "https://misura-test-benessere.netlify.app";
const previewOriginAllowed = (origin: string) => /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const originAllowed = (origin: string) => !origin || allowed.includes(origin) || origin === productionOrigin || previewOriginAllowed(origin);
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || productionOrigin, "Content-Type": "application/json" } });
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))); }

Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return json({ error: "Origin non autorizzata." }, 403, productionOrigin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || "" } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);
  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY (fallback server-side)") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID"), redirectUri = Deno.env.get("NEXTWAY_GMAIL_REDIRECT_URI");
  const missingConfiguration = [!token ? "Authorization bearer" : null, !url ? "SUPABASE_URL" : null, !key ? "SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY)" : null, !service ? "SUPABASE_SERVICE_ROLE_KEY (fallback server-side)" : null, !clientId ? "GOOGLE_OAUTH_CLIENT_ID" : null, !redirectUri ? "NEXTWAY_GMAIL_REDIRECT_URI" : null].filter(Boolean);
  if (missingConfiguration.length) return json({ error: "Configurazione OAuth Gmail incompleta.", missing_configuration: missingConfiguration }, 503, origin);
  const userClient = createClient(url!, key!, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);
  const admin = createClient(url!, service!, { auth: { persistSession: false, autoRefreshToken: false } });
  const raw = new Uint8Array(32); crypto.getRandomValues(raw);
  const state = b64(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  const stateHash = await sha256(state);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  const { error: insertError } = await admin.from("nextway_gmail_oauth_states").insert({ state_hash: stateHash, owner_profile_id: auth.user.id, expires_at: expiresAt });
  if (insertError) return json({ error: "Impossibile inizializzare l'autorizzazione Gmail." }, 503, origin);
  const params = new URLSearchParams({
    client_id: clientId!, redirect_uri: redirectUri!, response_type: "code",
    scope: "https://www.googleapis.com/auth/gmail.readonly",
    access_type: "offline", prompt: "consent", state
  });
  return json({ authorization_url: "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString(), expires_in_seconds: 600, scopes: ["https://www.googleapis.com/auth/gmail.readonly"] }, 200, origin);
});
