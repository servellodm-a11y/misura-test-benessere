import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const environment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = environment !== "test" && environment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const configuredOrigins = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "")
  .split(",").map((value) => value.trim().replace(/\/$/, "")).filter(Boolean);
const previewOriginAllowed = (origin: string) => !productionMode && (
  /^https:\/\/[a-z0-9-]+\.misura-test-benessere\.pages\.dev$/i.test(origin) ||
  /^https:\/\/deploy-preview-\d+--misura-test-benessere\.netlify\.app$/i.test(origin)
);
const allowedOrigins = productionMode
  ? (canonicalOrigin.startsWith("https://") && configuredOrigins.includes(canonicalOrigin) ? [canonicalOrigin] : [])
  : [...new Set([...configuredOrigins, "http://localhost:8000"])];
const originAllowed = (origin: string) => !origin || (productionMode
  ? origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
  : allowedOrigins.includes(origin) || previewOriginAllowed(origin));
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), {
  status,
  headers: { ...headers, "Access-Control-Allow-Origin": origin || allowedOrigins[0] || "", "Content-Type": "application/json; charset=utf-8" },
});
const uuid = (value: unknown) => typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const safeUrl = (value: unknown) => {
  try {
    const url = new URL(String(value ?? ""));
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return "";
    url.hash = "";
    url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
    ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "ref", "source"].forEach((key) => url.searchParams.delete(key));
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    return url.toString().replace(/\/$/, "").slice(0, 2048);
  } catch { return ""; }
};
const platforms = new Set(["facebook", "instagram", "linkedin", "other_public"]);
const signalTypes = new Set(["collaboration_interest", "customer_information_request", "not_relevant", "uncertain"]);
const identityStates = new Set(["unverified", "verified", "rejected", "not_identifiable"]);
const reviewStates = new Set(["pending", "approved", "rejected"]);
const table = "nextway_interaction_opportunity_signals";

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return json({ error: "Origin non autorizzata." }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || allowedOrigins[0] || "" } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!token || !supabaseUrl || !publishableKey) return json({ error: "Configurazione NEXTWAY non disponibile." }, 503, origin);

  const userClient = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 16000) return json({ error: "Richiesta troppo grande." }, 413, origin);
    body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid");
  } catch { return json({ error: "Corpo JSON non valido." }, 400, origin); }

  const action = clean(body.action, 24) || "list";
  const workspaceId = clean(body.workspace_id, 36);
  if (!uuid(workspaceId)) return json({ error: "Workspace non valido." }, 400, origin);
  const reviewerRoles = ["workspace_owner", "workspace_admin", "workspace_manager"];
  const memberRoles = [...reviewerRoles, "workspace_member"];
  const { data: access, error: accessError } = await userClient.rpc("nextway_has_workspace_access", {
    p_workspace_id: workspaceId,
    p_allowed_roles: action === "review" || action === "attach_lead" ? reviewerRoles : memberRoles,
  });
  if (accessError || access !== true) return json({ error: "Non hai i permessi necessari in questo workspace." }, 403, origin);

  if (action === "list") {
    const reviewStatus = clean(body.review_status, 16);
    if (reviewStatus && !reviewStates.has(reviewStatus)) return json({ error: "Filtro revisione non valido." }, 400, origin);
    let query = userClient.from(table).select("id,workspace_id,source_prospect_identity_id,source_prospect_url,platform,source_post_url,source_post_id,comment_url,comment_excerpt,commenter_display_name,commenter_profile_url,signal_type,evidence_excerpt,collection_method,identity_verification_status,review_status,reviewed_by,reviewed_at,crm_lead_id,commented_at,observed_at,created_at")
      .eq("workspace_id", workspaceId).order("observed_at", { ascending: false }).limit(100);
    if (reviewStatus) query = query.eq("review_status", reviewStatus);
    const { data, error } = await query;
    if (error) return json({ error: "El registro delle segnalazioni non è disponibile. Verificare che la migration sia stata applicata nell'ambiente previsto." }, 503, origin);
    return json({ signals: data ?? [] }, 200, origin);
  }

  if (!serviceRoleKey) return json({ error: "Servizio di scrittura centrale non configurato." }, 503, origin);
  const writer = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

  if (action === "create") {
    const requestedIdentityId = clean(body.source_prospect_identity_id, 36);
    const sourceProspectUrl = safeUrl(body.source_prospect_url);
    const sourcePostUrl = safeUrl(body.source_post_url);
    const platform = clean(body.platform, 24);
    const commentExcerpt = clean(body.comment_excerpt, 1200);
    const signalType = clean(body.signal_type, 40);
    const collectionMethod = clean(body.collection_method, 32);
    const commenterName = clean(body.commenter_display_name, 240) || null;
    const commenterProfileUrl = body.commenter_profile_url ? safeUrl(body.commenter_profile_url) : null;
    const commentUrl = body.comment_url ? safeUrl(body.comment_url) : null;
    const sourcePostId = clean(body.source_post_id, 240) || null;
    const commentExternalId = clean(body.comment_external_id, 240) || null;
    const evidenceExcerpt = clean(body.evidence_excerpt, 700) || null;
    if (/\b(diagnosi|patologia|patologie|terapia|terapie|referto|referti|sintomo|sintomi|malattia|malattie|farmaco|farmaci|glicemia|pressione arteriosa)\b/i.test(commentExcerpt + " " + (evidenceExcerpt ?? ""))) {
      return json({ error: "La segnalazione contiene possibili dati sanitari o sensibili: estratto non registrato." }, 400, origin);
    }
    const commentedAt = body.commented_at ? clean(body.commented_at, 40) : null;
    if ((requestedIdentityId && !uuid(requestedIdentityId)) || !sourceProspectUrl || !sourcePostUrl || !platforms.has(platform) ||
        commentExcerpt.length < 1 || !signalTypes.has(signalType) ||
        !["manual_public_review", "official_api"].includes(collectionMethod) || (!commentUrl && !commentExternalId) ||
        (body.commenter_profile_url && !commenterProfileUrl) || (body.comment_url && !commentUrl) ||
        (commentedAt && Number.isNaN(Date.parse(commentedAt)))) {
      return json({ error: "Dati della segnalazione incompleti o non validi." }, 400, origin);
    }
    let identityQuery = writer.from("nextway_prospect_identity_archive")
      .select("id,workspace_id,archive_status,canonical_url");
    identityQuery = requestedIdentityId
      ? identityQuery.eq("id", requestedIdentityId)
      : identityQuery.eq("canonical_url", sourceProspectUrl);
    const { data: identity, error: identityError } = await identityQuery.maybeSingle();
    if (identityError || !identity || identity.workspace_id !== workspaceId ||
        !["reviewed", "acquired"].includes(identity.archive_status) ||
        String(identity.canonical_url ?? "").replace(/\/$/, "").toLowerCase() !== sourceProspectUrl.replace(/\/$/, "").toLowerCase()) {
      return json({ error: "Il prospect sorgente deve essere verificato e appartenere allo stesso workspace." }, 403, origin);
    }
    const { data, error } = await writer.from(table).insert({
      workspace_id: workspaceId,
      created_by: auth.user.id,
      source_prospect_identity_id: identity.id,
      source_prospect_url: sourceProspectUrl,
      platform,
      source_post_url: sourcePostUrl,
      source_post_id: sourcePostId,
      comment_external_id: commentExternalId,
      comment_url: commentUrl,
      comment_excerpt: commentExcerpt,
      commenter_display_name: commenterName,
      commenter_profile_url: commenterProfileUrl,
      signal_type: signalType,
      evidence_excerpt: evidenceExcerpt,
      collection_method: collectionMethod,
      commented_at: commentedAt,
    }).select("id,review_status,identity_verification_status").single();
    if (error?.code === "23505") return json({ error: "Segnalazione già registrata: possibile duplicato.", duplicate: true }, 409, origin);
    if (error) return json({ error: "Salvataggio non riuscito. Verificare lo stato della migration e i vincoli del workspace." }, 503, origin);
    return json({ created: true, signal: data }, 201, origin);
  }

  if (action === "review") {
    const signalId = clean(body.signal_id, 36);
    const reviewStatus = clean(body.review_status, 16);
    const identityStatus = clean(body.identity_verification_status, 24);
    if (!uuid(signalId) || !["approved", "rejected"].includes(reviewStatus) || !identityStates.has(identityStatus)) {
      return json({ error: "Esito di revisione non valido." }, 400, origin);
    }
    if (reviewStatus === "approved" && identityStatus !== "verified") {
      return json({ error: "Per approvare una segnalazione occorre verificare l'identità." }, 400, origin);
    }
    const { data: existing, error: existingError } = await writer.from(table).select("id,workspace_id,review_status,crm_lead_id")
      .eq("id", signalId).eq("workspace_id", workspaceId).maybeSingle();
    if (existingError || !existing) return json({ error: "Segnalazione non trovata nel workspace." }, 404, origin);
    if (existing.crm_lead_id) return json({ error: "Segnalazione già collegata al CRM: revisione bloccata." }, 409, origin);
    if (existing.review_status !== "pending") return json({ error: "La segnalazione è già stata revisionata." }, 409, origin);
    const { data, error } = await writer.from(table).update({
      review_status: reviewStatus,
      identity_verification_status: identityStatus,
      reviewed_by: auth.user.id,
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq("id", signalId).eq("workspace_id", workspaceId).select("id,review_status,identity_verification_status,reviewed_by,reviewed_at").single();
    if (error) return json({ error: "Aggiornamento revisione non riuscito." }, 503, origin);
    return json({ reviewed: true, signal: data }, 200, origin);
  }

  if (action === "attach_lead") {
    const signalId = clean(body.signal_id, 36);
    const leadId = clean(body.lead_id, 36);
    if (!uuid(signalId) || !uuid(leadId)) return json({ error: "Seleziona una segnalazione e un Lead validi." }, 400, origin);
    const { data: lead, error: leadError } = await userClient.from("nextway_leads")
      .select("id,workspace_id").eq("id", leadId).eq("workspace_id", workspaceId).maybeSingle();
    if (leadError || !lead) return json({ error: "Lead non trovato o non autorizzato nel workspace." }, 404, origin);
    const { data: signal, error: signalError } = await writer.from(table)
      .select("id,review_status,identity_verification_status,signal_type,crm_lead_id")
      .eq("id", signalId).eq("workspace_id", workspaceId).maybeSingle();
    if (signalError || !signal) return json({ error: "Segnalazione non trovata nel workspace." }, 404, origin);
    if (signal.review_status !== "approved" || signal.identity_verification_status !== "verified" || !["collaboration_interest", "customer_information_request"].includes(signal.signal_type)) {
      return json({ error: "Prima occorre approvare la segnalazione e verificare l'identità." }, 409, origin);
    }
    if (signal.crm_lead_id) return json({ error: "La segnalazione è già collegata a un Lead." }, 409, origin);
    const { data, error } = await writer.from(table).update({ crm_lead_id: leadId, updated_at: new Date().toISOString() })
      .eq("id", signalId).eq("workspace_id", workspaceId).eq("review_status", "approved").eq("identity_verification_status", "verified").is("crm_lead_id", null)
      .select("id,crm_lead_id").single();
    if (error) return json({ error: "Collegamento CRM non riuscito." }, 503, origin);
    return json({ attached: true, signal: data }, 200, origin);
  }

  return json({ error: "Azione non supportata." }, 400, origin);
});
