import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const configuredOrigins = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "")
  .split(",").map((value) => value.trim().replace(/\/$/, "")).filter(Boolean);
const previewOriginAllowed = (origin: string) => !productionMode &&
  /^https:\/\/[a-z0-9-]+\.misura-test-benessere\.pages\.dev$/i.test(origin);
const allowedOrigins = productionMode
  ? (canonicalOrigin.startsWith("https://") && configuredOrigins.includes(canonicalOrigin) ? [canonicalOrigin] : [])
  : [...new Set([...configuredOrigins, ...(!productionMode ? ["http://localhost:8000"] : [])])];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function respond(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    },
  });
}
function isAllowedOrigin(origin: string) {
  if (!origin) return true;
  return productionMode
    ? !!canonicalOrigin && origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
    : allowedOrigins.includes(origin) || previewOriginAllowed(origin);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return respond({}, 200, origin);
  if (req.method !== "POST") return respond({ error: "Metodo non consentito" }, 405, origin);
  if (!isAllowedOrigin(origin)) return respond({ error: "Origine non autorizzata" }, 403, origin);

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return respond({ error: "Autenticazione richiesta" }, 401, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  let managedSecretKey: string | null = null;
  if (secretKeysRaw) {
    try {
      const secretKeys = JSON.parse(secretKeysRaw);
      managedSecretKey = typeof secretKeys?.default === "string" ? secretKeys.default : null;
    } catch { managedSecretKey = null; }
  }
  const serviceKey = managedSecretKey ?? Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY");
  let publicKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "";
  if (publicKey.trim()) {
    try {
      const parsed = JSON.parse(publicKey);
      publicKey = typeof parsed === "string" ? parsed : (parsed.default ?? parsed[Object.keys(parsed)[0]] ?? "");
    } catch { publicKey = publicKey.trim(); }
  }
  publicKey = publicKey || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!supabaseUrl || !serviceKey || !publicKey) {
    return respond({ error: "Servizio di revisione conversioni non configurato" }, 503, origin);
  }

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > 4096) return respond({ error: "Richiesta troppo grande" }, 413, origin);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("JSON");
    body = parsed as Record<string, unknown>;
  } catch {
    return respond({ error: "JSON non valido" }, 400, origin);
  }

  const caller = createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) return respond({ error: "Sessione non valida" }, 401, origin);
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("role,active").eq("id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "platform_admin" || profile.active !== true) {
      return respond({ error: "Operazione riservata a un account platform_admin attivo" }, 403, origin);
    }

    if (body.action === "list_conversion_requests") {
      const requestId = typeof body.request_id === "string" ? body.request_id : "";
      const query = admin.from("nextway_lead_conversion_requests")
        .select("id,lead_id,owner_profile_id,workspace_id,conversion_type,full_name,email,phone,status,review_notes,reviewed_at,created_at,updated_at");
      if (requestId) {
        if (!uuidPattern.test(requestId)) return respond({ error: "request_id non valido" }, 400, origin);
        const { data, error } = await query.eq("id", requestId).maybeSingle();
        if (error) throw error;
        return respond({ success: true, requests: data ? [data] : [] }, 200, origin);
      }
      const { data, error } = await query.order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return respond({ success: true, requests: data ?? [] }, 200, origin);
    }

    if (body.action === "review_conversion_request") {
      const requestId = String(body.request_id ?? "");
      const decision = String(body.decision ?? "");
      const notes = typeof body.review_notes === "string" ? body.review_notes.trim() : "";
      if (!uuidPattern.test(requestId)) return respond({ error: "request_id non valido" }, 400, origin);
      if (!["approve", "reject"].includes(decision)) return respond({ error: "Decisione non valida" }, 400, origin);
      if (notes.length > 1000 || (decision === "reject" && !notes)) {
        return respond({ error: "La motivazione del rifiuto è obbligatoria e non può superare 1.000 caratteri." }, 400, origin);
      }
      const { data, error } = await caller.rpc("nextway_review_lead_conversion_request", {
        p_request_id: requestId,
        p_decision: decision,
        p_review_notes: notes || null,
      });
      if (error) throw error;
      return respond({ success: true, review: data }, 200, origin);
    }

    return respond({ error: "Azione non riconosciuta" }, 400, origin);
  } catch (error) {
    console.error("NEXTWAY conversion review action failed", {
      action: String(body.action ?? "unknown"),
      code: error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code ?? "") : "unknown",
    });
    return respond({ error: "Operazione amministrativa non completata. Ricarica e riprova." }, 500, origin);
  }
});
