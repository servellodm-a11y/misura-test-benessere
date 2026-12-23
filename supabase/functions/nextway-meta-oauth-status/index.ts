import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim();
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim()).filter(Boolean))];
const productionOrigin = canonicalOrigin || "https://misura-test-benessere.netlify.app";
const previewOriginAllowed = (origin: string) => !productionMode && /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const isAllowedOrigin = (origin: string) => Boolean(origin) && (productionMode
  ? Boolean(canonicalOrigin && origin === canonicalOrigin && allowed.includes(origin))
  : allowed.includes(origin) || origin === productionOrigin || previewOriginAllowed(origin));
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || productionOrigin, "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !isAllowedOrigin(origin)) return json({ error: "Origin non autorizzata." }, 403, productionOrigin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || productionOrigin } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);

  const bearer = req.headers.get("Authorization") ?? "";
  const token = bearer.replace(/^Bearer\s+/i, "");
  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const publishable = (Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "").trim();
  const secretMapRaw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  let defaultSecretKey = "";
  try { if (secretMapRaw) { const parsed = JSON.parse(secretMapRaw); if (parsed && typeof parsed.default === "string") defaultSecretKey = parsed.default.trim(); } }
  catch { console.error("[meta-oauth-status] Supabase secret-key map is invalid JSON"); }
  const service = (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? defaultSecretKey).trim();
  if (!token || !url || !publishable || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);

  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: connection, error: connectionError }, { data: assets, error: assetsError }] = await Promise.all([
    admin.from("nextway_meta_connections").select("meta_user_id,display_name,token_expires_at,granted_scopes,connected_at,updated_at").eq("owner_profile_id", auth.user.id).maybeSingle(),
    admin.from("nextway_meta_assets").select("id,asset_type,external_id,name,username,parent_page_id,page_tasks,discovered_at,updated_at").eq("owner_profile_id", auth.user.id).order("asset_type").order("name")
  ]);
  if (connectionError || assetsError) return json({ error: "Stato del collegamento Meta non disponibile." }, 503, origin);
  return json({
    connected: Boolean(connection),
    display_name: connection?.display_name ?? null,
    token_expires_at: connection?.token_expires_at ?? null,
    granted_scopes: Array.isArray(connection?.granted_scopes) ? connection.granted_scopes : [],
    connected_at: connection?.connected_at ?? null,
    updated_at: connection?.updated_at ?? null,
    assets: (assets ?? []).map(asset => ({
      id: asset.id, asset_type: asset.asset_type, external_id: asset.external_id, name: asset.name,
      username: asset.username, parent_page_id: asset.parent_page_id,
      page_tasks: Array.isArray(asset.page_tasks) ? asset.page_tasks : [],
      discovered_at: asset.discovered_at
    }))
  }, 200, origin);
});
