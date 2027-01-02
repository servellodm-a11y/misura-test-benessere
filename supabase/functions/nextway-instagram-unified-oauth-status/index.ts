import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
  const service = (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? defaultSecret).trim();
  if (!token || !url || !publishable || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);
  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: connection, error: connectionError }, { data: assets, error: assetsError }, { data: webhook, error: webhookError }] = await Promise.all([
    admin.from("nextway_instagram_unified_connections").select("client_business_id,config_id,connected_at,updated_at").eq("owner_profile_id", auth.user.id).maybeSingle(),
    admin.from("nextway_instagram_unified_assets").select("external_id,username,discovered_at,updated_at").eq("owner_profile_id", auth.user.id).order("username"),
    admin.from("nextway_instagram_unified_webhook_status").select("status,subscribed_accounts,error_code,updated_at").eq("owner_profile_id", auth.user.id).maybeSingle()
  ]);
  if (connectionError || assetsError || webhookError) return json({ error: "Stato del collegamento Instagram non disponibile." }, 503, origin);
  const webhookSubscription = {
    status: webhook?.status ?? "not_configured",
    subscribed_accounts: webhook?.subscribed_accounts ?? 0,
    error: webhook?.error_code ?? undefined,
    updated_at: webhook?.updated_at ?? null
  };
  return json({ connected: Boolean(connection), client_business_id: connection?.client_business_id ?? null, config_id: connection?.config_id ?? null, connected_at: connection?.connected_at ?? null, updated_at: connection?.updated_at ?? null, assets: assets ?? [], webhook_subscription: webhookSubscription }, 200, origin);
});
