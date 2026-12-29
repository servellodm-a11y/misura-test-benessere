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
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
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
  } catch { console.error("[linkedin-oauth-status] SUPABASE_SECRET_KEYS is present but is not valid JSON"); }
  const service = (defaultSecretKey || Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!token || !url || !publishable || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);
  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: connection, error: connectionError } = await admin.from("nextway_linkedin_connections").select("token_expires_at, granted_scopes").eq("owner_profile_id", auth.user.id).maybeSingle();
  if (connectionError) {
    console.error("[linkedin-oauth-status] Connection lookup failed:", connectionError.code || "database_error");
    return json({ error: "Stato del collegamento LinkedIn non disponibile." }, 503, origin);
  }
  if (!connection) return json({ connected: false, granted_scopes: [], can_read_posts: false, can_send_messages: false, can_publish: false }, 200, origin);
  const grantedScopes = Array.isArray(connection.granted_scopes) ? connection.granted_scopes : [];
  const tokenValid = Number.isFinite(Date.parse(connection.token_expires_at)) && Date.parse(connection.token_expires_at) > Date.now();
  return json({ connected: true, token_expires_at: connection.token_expires_at, granted_scopes: grantedScopes, can_read_posts: false, can_send_messages: false, can_publish: tokenValid && grantedScopes.includes("w_member_social") }, 200, origin);
});
