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

  try {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\\s+/i, "");
    const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
    const publishableKeysRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "";
    let publishable = (Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? req.headers.get("apikey") ?? "").trim();
    try {
      if (publishableKeysRaw) {
        const keys = JSON.parse(publishableKeysRaw);
        if (typeof keys?.default === "string" && keys.default.trim()) publishable = keys.default.trim();
      }
    } catch {
      console.error("[ig-unified-status] Invalid publishable-key map");
    }
    if (!token || !url || !publishable) {
      return json({ error: "Sessione o configurazione Supabase non disponibile." }, 200, origin);
    }

    const userClient = createClient(url, publishable, {
      global: { headers: { Authorization: "Bearer " + token } },
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data: auth, error: authError } = await userClient.auth.getUser(token);
    if (authError || !auth.user) {
      return json({ error: "Sessione NEXTWAY non valida.", diagnostic: authError?.code ?? "invalid_session" }, 200, origin);
    }

    const { data, error } = await userClient.rpc("nextway_instagram_unified_get_status");
    if (error) {
      console.error("[ig-unified-status] Status RPC failed:", error.code ?? "unknown", error.message?.slice(0, 120) ?? "");
      return json({ error: "Lettura dello stato Instagram non riuscita.", diagnostic: error.code ?? "status_rpc_failed" }, 200, origin);
    }
    if (!data || typeof data.connected !== "boolean") {
      return json({ error: "La procedura protetta non ha restituito uno stato valido.", diagnostic: "invalid_status_payload" }, 200, origin);
    }
    return json(data, 200, origin);
  } catch (error) {
    const diagnostic = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_ .:-]/g, "_").slice(0, 160) : "unknown_runtime_error";
    console.error("[ig-unified-status] Unhandled request error:", diagnostic);
    return json({ error: "Lettura dello stato Instagram non riuscita.", diagnostic }, 200, origin);
  }
});
