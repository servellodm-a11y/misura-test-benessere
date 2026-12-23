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
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);
const previewOriginAllowed = (origin: string) => !productionMode &&
  /^https:\/\/[a-z0-9-]+\.misura-test-benessere\.pages\.dev$/i.test(origin);
const allowedOrigins = productionMode
  ? (canonicalOrigin && canonicalOrigin.startsWith("https://") && configuredOrigins.includes(canonicalOrigin)
    ? [canonicalOrigin]
    : [])
  : [...new Set([...configuredOrigins, ...(!productionMode ? ["http://localhost:8000"] : [])])];
function isAllowedOrigin(origin: string) {
  if (!origin) return true;
  return productionMode
    ? !!canonicalOrigin && origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
    : allowedOrigins.includes(origin) || previewOriginAllowed(origin);
}

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const modulePattern = /^[a-z0-9][a-z0-9_-]{1,63}$/;
const allowedSourceTypes = new Set([
  "official_document", "scientific_publication", "training_material", "faq", "policy", "other",
]);
const MAX_BODY_BYTES = 4_000_000;
const MAX_CONTENT_CHARS = 500_000;
const CHUNK_SIZE = 9_000;
const CHUNK_OVERLAP = 500;

function respond(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      ...(origin && isAllowedOrigin(origin)
        ? { "Access-Control-Allow-Origin": origin }
        : {}),
    },
  });
}

function chunkText(input: string) {
  const text = input.replace(/\r\n?/g, "\n").replace(/[\t ]+\n/g, "\n").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + CHUNK_SIZE, text.length);
    if (end < text.length) {
      const boundary = text.lastIndexOf("\n\n", end);
      const sentence = text.lastIndexOf(". ", end);
      const candidate = Math.max(boundary, sentence);
      if (candidate > start + Math.floor(CHUNK_SIZE * 0.6)) end = candidate + 1;
    }
    const part = text.slice(start, end).trim();
    if (part) chunks.push(part);
    if (end >= text.length) break;
    start = Math.max(start + 1, end - CHUNK_OVERLAP);
  }
  return chunks;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return respond({}, 200, origin);
  if (req.method !== "POST") return respond({ error: "Metodo non consentito" }, 405, origin);
  if (!isAllowedOrigin(origin)) {
    return respond({ error: "Origine non autorizzata" }, 403, origin);
  }

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) {
    return respond({ error: "Autenticazione richiesta" }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKeysRaw = Deno.env.get("SUPABASE_SECRET_KEYS");
  let managedSecretKey: string | null = null;
  if (secretKeysRaw) {
    try {
      const secretKeys = JSON.parse(secretKeysRaw);
      managedSecretKey = typeof secretKeys?.default === "string" ? secretKeys.default : null;
    } catch {
      managedSecretKey = null;
    }
  }
  const serviceKey = managedSecretKey ?? Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY");
  let publicKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "";
  if (publicKey.trim()) {
    try {
      const parsed = JSON.parse(publicKey);
      publicKey = typeof parsed === "string"
        ? parsed
        : (parsed.default ?? parsed[Object.keys(parsed)[0]] ?? "");
    } catch {
      publicKey = publicKey.trim();
    }
  }
  publicKey = publicKey || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ||
    Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!supabaseUrl || !serviceKey || !publicKey) {
    return respond({ error: "Servizio di ingestione non configurato" }, 503, origin);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return respond({ error: "Richiesta troppo grande" }, 413, origin);
  let raw = "";
  try {
    raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return respond({ error: "Richiesta troppo grande" }, 413, origin);
    }
  } catch {
    return respond({ error: "Corpo della richiesta non leggibile" }, 400, origin);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("JSON");
    body = parsed as Record<string, unknown>;
  } catch {
    return respond({ error: "JSON non valido" }, 400, origin);
  }

  const workspaceId = body.workspace_id;
  if (typeof workspaceId !== "string" || !uuidPattern.test(workspaceId)) {
    return respond({ error: "workspace_id obbligatorio e non valido" }, 400, origin);
  }
  const moduleKey = body.module_key;
  const title = body.title;
  const sourceType = body.source_type;
  const languageCode = body.language_code ?? "it";
  const content = body.content;
  if (typeof moduleKey !== "string" || !modulePattern.test(moduleKey)) {
    return respond({ error: "module_key non valido" }, 400, origin);
  }
  if (typeof title !== "string" || !title.trim() || title.trim().length > 240) {
    return respond({ error: "Titolo non valido" }, 400, origin);
  }
  if (typeof sourceType !== "string" || !allowedSourceTypes.has(sourceType)) {
    return respond({ error: "source_type non valido" }, 400, origin);
  }
  if (typeof languageCode !== "string" || !["it", "en"].includes(languageCode)) {
    return respond({ error: "Lingua non supportata: sono ammessi italiano (it) e inglese (en)" }, 400, origin);
  }
  if (typeof content !== "string" || !content.trim() || content.length > MAX_CONTENT_CHARS) {
    return respond({ error: "Contenuto vuoto o oltre il limite di 500.000 caratteri" }, 400, origin);
  }
  const sourceReference = typeof body.source_reference === "string"
    ? body.source_reference.trim().slice(0, 1000) || null : null;
  const versionLabel = typeof body.version_label === "string"
    ? body.version_label.trim().slice(0, 80) || null : null;
  const validFrom = typeof body.valid_from === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.valid_from)
    ? body.valid_from : null;
  const validUntil = typeof body.valid_until === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.valid_until)
    ? body.valid_until : null;
  if (body.valid_from != null && !validFrom) return respond({ error: "valid_from non valida" }, 400, origin);
  if (body.valid_until != null && !validUntil) return respond({ error: "valid_until non valida" }, 400, origin);
  if (validFrom && validUntil && validUntil < validFrom) {
    return respond({ error: "Intervallo di validita non valido" }, 400, origin);
  }

  const materialKind = typeof body.material_kind === "string" ? body.material_kind : "general";
  const audienceType = typeof body.audience_type === "string" ? body.audience_type : "both";
  const productName = typeof body.product_name === "string" ? body.product_name.trim().slice(0, 160) || null : null;
  const ingredientName = typeof body.ingredient_name === "string" ? body.ingredient_name.trim().slice(0, 160) || null : null;
  const topicKey = typeof body.topic_key === "string" ? body.topic_key.trim().slice(0, 100) || null : null;
  const marketCode = typeof body.market_code === "string" ? body.market_code.trim().toUpperCase().slice(0, 16) || null : null;
  const doi = typeof body.doi === "string" ? body.doi.trim().slice(0, 240) || null : null;
  const authors = typeof body.authors === "string" ? body.authors.trim().slice(0, 1000) || null : null;
  const publicationDate = typeof body.publication_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.publication_date) ? body.publication_date : null;
  const evidenceScope = typeof body.evidence_scope === "string" && body.evidence_scope ? body.evidence_scope : null;
  const evidenceSummary = typeof body.evidence_summary === "string" ? body.evidence_summary.trim().slice(0, 3000) || null : null;
  const mediaUrl = typeof body.media_url === "string" ? body.media_url.trim().slice(0, 2048) || null : null;
  const durationSeconds = body.duration_seconds == null || body.duration_seconds === "" ? null : Number(body.duration_seconds);
  const rightsStatus = typeof body.rights_status === "string" ? body.rights_status : "unverified";
  if (!["general", "product_sheet", "scientific_evidence", "video"].includes(materialKind)) {
    return respond({ error: "material_kind non valido" }, 400, origin);
  }
  if (!["customer", "partner", "both"].includes(audienceType)) {
    return respond({ error: "audience_type non valido" }, 400, origin);
  }
  if (evidenceScope && !["finished_product", "ingredient", "general"].includes(evidenceScope)) {
    return respond({ error: "evidence_scope non valido" }, 400, origin);
  }
  if (marketCode && !/^[A-Z0-9-]{2,16}$/.test(marketCode)) {
    return respond({ error: "market_code non valido" }, 400, origin);
  }
  if (doi && !/^10\.[0-9]{4,9}\/[^\s]+$/.test(doi)) {
    return respond({ error: "DOI non valido" }, 400, origin);
  }
  if (body.publication_date != null && body.publication_date !== "" && !publicationDate) {
    return respond({ error: "publication_date non valida" }, 400, origin);
  }
  if (mediaUrl && (!/^https:\/\//i.test(mediaUrl))) {
    return respond({ error: "media_url deve usare HTTPS" }, 400, origin);
  }
  if (durationSeconds != null && (!Number.isInteger(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400)) {
    return respond({ error: "duration_seconds non valido" }, 400, origin);
  }
  if (!["unverified", "authorized", "restricted"].includes(rightsStatus)) {
    return respond({ error: "rights_status non valido" }, 400, origin);
  }
  if (materialKind === "video" && !mediaUrl) {
    return respond({ error: "Un video richiede un URL HTTPS" }, 400, origin);
  }
  if (materialKind === "product_sheet" && sourceType !== "official_document") {
    return respond({ error: "Una scheda prodotto deve provenire da un documento ufficiale" }, 400, origin);
  }
  if (materialKind === "product_sheet" && !productName) {
    return respond({ error: "Indica il prodotto a cui si riferisce la scheda tecnica" }, 400, origin);
  }
  if (materialKind === "scientific_evidence") {
    if (sourceType !== "scientific_publication" || !evidenceScope) {
      return respond({ error: "Un'evidenza scientifica richiede fonte scientifica e ambito esplicito" }, 400, origin);
    }
    if (!doi && !sourceReference) {
      return respond({ error: "Indica un DOI o un riferimento verificabile per lo studio" }, 400, origin);
    }
    if (evidenceScope === "finished_product" && !productName) {
      return respond({ error: "Indica il prodotto finito a cui si riferisce lo studio" }, 400, origin);
    }
    if (evidenceScope === "ingredient" && !ingredientName) {
      return respond({ error: "Indica l'ingrediente a cui si riferisce lo studio" }, 400, origin);
    }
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
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role").eq("id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "platform_admin") {
      return respond({ error: "Operazione riservata a platform_admin" }, 403, origin);
    }

    const { data: workspace, error: workspaceError } = await admin
      .from("nextway_workspaces")
      .select("id, status")
      .eq("id", workspaceId)
      .maybeSingle();
    if (workspaceError) throw workspaceError;
    if (!workspace || workspace.status === "archived") {
      return respond({ error: "Workspace non trovato o archiviato" }, 404, origin);
    }

    const normalizedContent = content.replace(/\r\n?/g, "\n").trim();
    const hash = await sha256(normalizedContent);
    const { data: existing, error: existingError } = await admin
      .from("nextway_knowledge_documents")
      .select("id, title, approval_status")
      .eq("workspace_id", workspaceId)
      .eq("module_key", moduleKey)
      .eq("content_sha256", hash)
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) {
      return respond({
        success: true, duplicate: true, document_id: existing.id,
        title: existing.title, approval_status: existing.approval_status,
        message: "Contenuto gia registrato: nessun duplicato creato",
      }, 200, origin);
    }

    const parts = chunkText(normalizedContent);
    if (!parts.length) return respond({ error: "Nessun testo indicizzabile" }, 400, origin);
    const { data: document, error: insertError } = await admin
      .from("nextway_knowledge_documents")
      .insert({
        workspace_id: workspaceId,
        module_key: moduleKey, title: title.trim(), source_type: sourceType,
        source_reference: sourceReference, language_code: languageCode,
        version_label: versionLabel, valid_from: validFrom, valid_until: validUntil,
        material_kind: materialKind, product_name: productName, ingredient_name: ingredientName,
        topic_key: topicKey, audience_type: audienceType, market_code: marketCode,
        doi, authors, publication_date: publicationDate, evidence_scope: evidenceScope,
        evidence_summary: evidenceSummary, media_url: mediaUrl, duration_seconds: durationSeconds,
        rights_status: rightsStatus,
        approval_status: "pending", content_sha256: hash, uploaded_by: authData.user.id,
      })
      .select("id")
      .single();
    if (insertError?.code === "23505") {
      const { data: raced, error: raceReadError } = await admin
        .from("nextway_knowledge_documents")
        .select("id, title, approval_status")
        .eq("workspace_id", workspaceId)
        .eq("module_key", moduleKey)
        .eq("content_sha256", hash)
        .maybeSingle();
      if (raceReadError) throw raceReadError;
      if (raced) {
        return respond({
          success: true, duplicate: true, document_id: raced.id,
          title: raced.title, approval_status: raced.approval_status,
          message: "Contenuto gia registrato: nessun duplicato creato",
        }, 200, origin);
      }
    }
    if (insertError || !document) throw insertError ?? new Error("Documento non creato");

    const chunkRows = parts.map((part, index) => ({
      document_id: document.id,
      chunk_index: index,
      content: part,
      token_estimate: Math.ceil(part.length / 4),
    }));
    const { error: chunksError } = await admin.from("nextway_knowledge_chunks").insert(chunkRows);
    if (chunksError) {
      const { error: cleanupError } = await admin
        .from("nextway_knowledge_documents").delete().eq("id", document.id);
      if (cleanupError) console.error("Knowledge ingest cleanup failed", cleanupError.code ?? "unknown");
      throw new Error("Indicizzazione non completata; documento non pubblicato");
    }

    return respond({
      success: true, duplicate: false, document_id: document.id,
      approval_status: "pending", chunk_count: parts.length,
      content_sha256: hash,
      message: "Documento acquisito e indicizzato. Richiede approvazione amministrativa.",
    }, 201, origin);
  } catch (error) {
    const details = error && typeof error === "object" ? error as Record<string, unknown> : {};
    console.error("NEXTWAY knowledge ingestion failed", {
      code: typeof details.code === "string" ? details.code.slice(0, 32) : undefined,
    });
    return respond({ error: "Ingestione non completata" }, 500, origin);
  }
});
