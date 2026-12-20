import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { FEED_LIMITS, parseSyndicationFeed, validatePublicFeedUrl } from "../nextway-search/syndication-feed.mjs";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function json(data: unknown, status = 200, origin = "") {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin, "Content-Type": "application/json; charset=utf-8" },
  });
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const configuredOrigins = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ??
    "https://misura-test-benessere.netlify.app")
    .split(",").map((value) => value.trim()).filter(Boolean);
  const allowedOrigins = [...new Set([
    ...configuredOrigins,
    "http://localhost:8000",
    "https://feat-nextway-rss-atom-feed-p.misura-test-benessere.pages.dev",
  ])];
  if (origin && !allowedOrigins.includes(origin)) return json({ error: "Origin non autorizzata." }, 403, allowedOrigins[0] ?? "");
  const responseOrigin = origin || allowedOrigins[0] || "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...corsHeaders, "Access-Control-Allow-Origin": responseOrigin } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, responseOrigin);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!token || token === authorization) return json({ error: "Autenticazione richiesta." }, 401, responseOrigin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const rawPublishable = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "";
  let publishableKey: string | undefined;
  if (rawPublishable.trim()) {
    try {
      const parsed = JSON.parse(rawPublishable);
      publishableKey = typeof parsed === "string" ? parsed : (parsed.default ?? parsed[Object.keys(parsed)[0]]);
    } catch {
      publishableKey = rawPublishable.trim();
    }
  }
  publishableKey = publishableKey || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !publishableKey) return json({ error: "Configurazione server incompleta." }, 503, responseOrigin);
  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !userData.user) return json({ error: "Sessione scaduta o non autorizzata." }, 401, responseOrigin);

  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("active").eq("id", userData.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account non attivo." }, 403, responseOrigin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 8192) return json({ error: "Richiesta troppo grande." }, 413, responseOrigin);
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Corpo JSON non valido." }, 400, responseOrigin);
  }

  const workspaceId = String(body.workspace_id ?? "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId)) {
    return json({ error: "Workspace non valido." }, 400, responseOrigin);
  }
  const { data: access, error: accessError } = await supabase.rpc("nextway_has_workspace_access", {
    p_workspace_id: workspaceId,
    p_allowed_roles: ["workspace_owner", "workspace_admin", "workspace_manager", "workspace_member"],
  });
  if (accessError || access !== true) return json({ error: "Accesso al workspace non autorizzato." }, 403, responseOrigin);

  const checkedUrl = validatePublicFeedUrl(body.feed_url);
  if (!checkedUrl.ok || typeof checkedUrl.url !== "string") return json({ error: "URL del feed non valido o non pubblico.", reason: checkedUrl.reason }, 400, responseOrigin);

  let upstream: Response;
  try {
    upstream = await fetch(checkedUrl.url, {
      method: "GET",
      redirect: "error",
      signal: AbortSignal.timeout(10000),
      headers: {
        "Accept": "application/atom+xml, application/rss+xml, application/rdf+xml, application/xml, text/xml;q=0.9",
        "User-Agent": "NEXTWAY-Feed-Preview/1.0",
      },
    });
  } catch {
    return json({ error: "Feed non raggiungibile o reindirizzamento non consentito.", reason: "feed_unreachable" }, 502, responseOrigin);
  }
  if (!upstream.ok) return json({ error: "Il server del feed ha restituito un errore.", reason: "feed_http_error", status: upstream.status }, 502, responseOrigin);
  const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
  if (!/(xml|rss|atom|rdf|text\\/plain)/i.test(contentType)) return json({ error: "La risorsa non dichiara un formato XML/RSS/Atom.", reason: "unsupported_content_type" }, 415, responseOrigin);

  const declaredLength = Number(upstream.headers.get("content-length") || 0);
  if (declaredLength > FEED_LIMITS.max_bytes) return json({ error: "Il feed supera il limite consentito.", reason: "feed_too_large" }, 413, responseOrigin);
  const reader = upstream.body?.getReader();
  if (!reader) return json({ error: "Risposta del feed vuota.", reason: "empty_feed_response" }, 502, responseOrigin);
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > FEED_LIMITS.max_bytes) {
      await reader.cancel();
      return json({ error: "Il feed supera il limite consentito.", reason: "feed_too_large" }, 413, responseOrigin);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }

  try {
    const preview = parseSyndicationFeed(new TextDecoder().decode(bytes), checkedUrl.url, FEED_LIMITS.max_items);
    return json({
      ...preview,
      note: "Anteprima in sola lettura. Nessun prospect o Lead è stato creato o modificato; nessuna chiamata AI o ricerca a pagamento è stata eseguita.",
    }, 200, responseOrigin);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "invalid_feed";
    return json({ error: "Feed non valido o formato non supportato.", reason }, 422, responseOrigin);
  }
});
