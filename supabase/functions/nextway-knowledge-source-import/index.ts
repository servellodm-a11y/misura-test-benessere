import { createClient } from "npm:@supabase/supabase-js@2";
import { Buffer } from "node:buffer";
import * as pdfjs from "npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs";

const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const allowedOrigins = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(value => value.trim().replace(/\/$/, "")).filter(Boolean))];
const previewOriginAllowed = (origin: string) => !productionMode && /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const originAllowed = (origin: string) => productionMode
  ? !!canonicalOrigin && origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
  : (!origin || allowedOrigins.includes(origin) || previewOriginAllowed(origin));
const responseOrigin = (origin: string) => originAllowed(origin) ? (origin || canonicalOrigin || allowedOrigins[0] || "") : (canonicalOrigin && allowedOrigins.includes(canonicalOrigin) ? canonicalOrigin : allowedOrigins[0] || "");
const BUCKET = "nextway-knowledge";
const MAX_PDF_BYTES = 12 * 1024 * 1024;
const MAX_PDFS_PER_RUN = 10;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function respond(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), { status, headers: {
    ...corsHeaders, "Content-Type": "application/json",
    ...(originAllowed(origin) ? { "Access-Control-Allow-Origin": responseOrigin(origin) } : {}),
  }});
}
function normalizeError(error: unknown) {
  if (error instanceof Error) return { name: error.name, code: "", message: error.message.slice(0, 400) };
  if (error && typeof error === "object") {
    const value = error as Record<string, unknown>;
    return {
      name: typeof value.name === "string" ? value.name.slice(0, 80) : "SupabaseError",
      code: typeof value.code === "string" ? value.code.slice(0, 40) : "",
      message: typeof value.message === "string" ? value.message.slice(0, 400) : "Errore senza messaggio",
    };
  }
  return { name: "UnknownError", code: "", message: String(error).slice(0, 400) };
}

function safeFilename(value: string) {
  return value.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(-100) || "document.pdf";
}
function decodeHtml(value: string) {
  return value.replace(/&amp;/g, "&").replace(/&#x2F;/gi, "/").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}
function normalizeTitle(value: string) {
  return decodeHtml(value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ")).trim().slice(0, 240);
}
function allowedPdfUrl(raw: string, pageUrl: URL): URL | null {
  try {
    const url = new URL(raw, pageUrl);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (!(host === "zinzinowebstorage.blob.core.windows.net" ||
          host === "www.zinzino.com" || host === "zinzino.com")) return null;
    if (!/\.pdf(?:$|[?#])/i.test(url.pathname + url.search)) return null;
    return url;
  } catch { return null; }
}
async function sha256Bytes(bytes: Uint8Array) {
  const buffer = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buffer).set(bytes);
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function extractPdf(bytes: Uint8Array) {
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("Il file scaricato non è un PDF valido.");
  const task = pdfjs.getDocument({ data: bytes, useSystemFonts: true, isEvalSupported: false, disableFontFace: true });
  const pdf = await task.promise;
  try {
    if (pdf.numPages > 250) throw new Error("PDF oltre il limite di 250 pagine.");
    const pages: string[] = [];
    let total = 0;
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const line = content.items.map((item: any) => typeof item.str === "string" ? item.str : "").filter(Boolean).join(" ");
      pages.push(line); total += line.length;
      if (total > 500_000) throw new Error("Testo estratto oltre 500.000 caratteri.");
    }
    const result = pages.join("\n\n").trim();
    if (result.length < 20) throw new Error("PDF senza testo estraibile: OCR non disponibile.");
    return result;
  } finally { await pdf.destroy(); }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return respond({ error: "Origine non autorizzata." }, 403, origin);
  if (req.method === "OPTIONS") return respond({}, 200, origin);
  if (req.method !== "POST") return respond({ error: "Metodo non consentito." }, 405, origin);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return respond({ error: "Autenticazione richiesta." }, 401, origin);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY");
  let publicKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "";
  if (publicKey.trim()) {
    try {
      const parsed = JSON.parse(publicKey);
      publicKey = typeof parsed === "string" ? parsed : (parsed.default ?? parsed[Object.keys(parsed)[0]] ?? "");
    } catch { publicKey = publicKey.trim(); }
  }
  publicKey = publicKey || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!supabaseUrl || !serviceKey || !publicKey) return respond({ error: "Servizio non configurato." }, 503, origin);

  const caller = createClient(supabaseUrl, publicKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  let stage = "session_validation";
  try {
    stage = "session_validation";
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) return respond({ error: "Sessione non valida." }, 401, origin);
    stage = "profile_lookup";
    const { data: profile, error: profileError } = await admin.from("profiles").select("role,active").eq("id", authData.user.id).maybeSingle();
    if (profileError) throw new Error(`Profile lookup failed [${profileError.code || "SUPABASE_ERROR"}]: ${profileError.message || "unknown error"}`);
    if (profile?.role !== "platform_admin" || profile.active !== true) return respond({ error: "Operazione riservata a platform_admin attivo." }, 403, origin);

    stage = "request_validation";
    const body = await req.json();
    const workspaceId = String(body.workspace_id ?? "");
    const moduleKey = String(body.module_key ?? "zinzino-italia");
    const productName = String(body.product_name ?? "").trim().slice(0, 160);
    const languageCode = String(body.language_code ?? "it");
    const marketCode = String(body.market_code ?? "IT").toUpperCase();
    const audienceType = String(body.audience_type ?? "both");
    const pageRaw = String(body.product_url ?? "");
    if (!uuidPattern.test(workspaceId) || !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(moduleKey)) return respond({ error: "Workspace o modulo non validi." }, 400, origin);
    if (!productName || !["it", "en"].includes(languageCode) || !/^[A-Z0-9_-]{2,16}$/.test(marketCode) || !["both", "customer", "partner"].includes(audienceType)) return respond({ error: "Metadati prodotto, lingua, mercato o destinatario non validi." }, 400, origin);
    const pageUrl = new URL(pageRaw);
    if (pageUrl.protocol !== "https:" || !["www.zinzino.com", "zinzino.com"].includes(pageUrl.hostname.toLowerCase()) || !pageUrl.pathname.includes("/products/")) return respond({ error: "Inserisci una pagina prodotto HTTPS del sito ufficiale Zinzino." }, 400, origin);
    stage = "workspace_lookup";
    const { data: workspace, error: workspaceError } = await admin.from("nextway_workspaces").select("id,status,workspace_key").eq("id", workspaceId).maybeSingle();
    if (workspaceError) throw new Error(`Workspace lookup failed [${workspaceError.code || "SUPABASE_ERROR"}]: ${workspaceError.message || "unknown error"}`);
    if (!workspace || workspace.status !== "active" || workspace.workspace_key !== "zinzino-italia") return respond({ error: "È consentito importare soltanto nel workspace Zinzino Italia attivo." }, 409, origin);

    stage = "product_page_fetch";
    const pageResponse = await fetch(pageUrl.toString(), { headers: { "User-Agent": "NEXTWAY official-document importer/1.0", "Accept": "text/html" }, redirect: "follow" });
    if (!pageResponse.ok) return respond({ error: `Pagina prodotto non disponibile (HTTP ${pageResponse.status}).` }, 502, origin);
    const finalPageUrl = new URL(pageResponse.url);
    if (!["www.zinzino.com", "zinzino.com"].includes(finalPageUrl.hostname.toLowerCase())) return respond({ error: "La pagina ha reindirizzato fuori dal dominio ufficiale." }, 502, origin);
    stage = "product_page_read";
    const html = await pageResponse.text();
    if (html.length > 5_000_000) return respond({ error: "Pagina prodotto oltre il limite di 5 MB." }, 413, origin);

    const candidates = new Map<string, string>();
    const anchorPattern = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    for (const match of html.matchAll(anchorPattern)) {
      const pdfUrl = allowedPdfUrl(decodeHtml(match[1]), finalPageUrl);
      if (!pdfUrl) continue;
      const label = normalizeTitle(match[2]) || decodeURIComponent(pdfUrl.pathname.split("/").pop() || "Documento PDF");
      candidates.set(pdfUrl.toString(), label);
    }
    if (!candidates.size) return respond({ success: true, found: 0, imported: 0, duplicates: 0, documents: [], message: "Nessun PDF ufficiale collegato trovato nella pagina." }, 200, origin);

    stage = "pdf_discovery";
    const discovered = [...candidates.entries()].slice(0, MAX_PDFS_PER_RUN);
    const results: Array<Record<string, unknown>> = [];
    let imported = 0, duplicates = 0;
    for (const [pdfUrl, label] of discovered) {
      let storagePath: string | null = null;
      try {
        stage = "pdf_download";
        const fileResponse = await fetch(pdfUrl, { headers: { "User-Agent": "NEXTWAY official-document importer/1.0", "Accept": "application/pdf" }, redirect: "follow" });
        if (!fileResponse.ok) throw new Error(`Download non riuscito (HTTP ${fileResponse.status}).`);
        const finalFileUrl = new URL(fileResponse.url);
        if (!["zinzinowebstorage.blob.core.windows.net", "www.zinzino.com", "zinzino.com"].includes(finalFileUrl.hostname.toLowerCase())) throw new Error("Il PDF ha reindirizzato fuori dai domini autorizzati.");
        const declared = Number(fileResponse.headers.get("content-length") || 0);
        if (declared > MAX_PDF_BYTES) throw new Error("PDF oltre 12 MB.");
        stage = "pdf_read";
        const bytes = new Uint8Array(await fileResponse.arrayBuffer());
        if (!bytes.length || bytes.length > MAX_PDF_BYTES) throw new Error("Dimensione PDF non valida.");
        let extracted: string | null = null;
        try {
          stage = "pdf_extraction";
          extracted = await extractPdf(bytes);
        } catch (error) {
          const message = error instanceof Error ? error.message : "";
          if (message !== "PDF senza testo estraibile: OCR non disponibile.") throw error;
        }
        const fileName = decodeURIComponent(finalFileUrl.pathname.split("/").pop() || "document.pdf");
        const lower = (label + " " + fileName).toLowerCase();
        const isProductSheet = /product\s*sheet|scheda\s*(tecnica|prodotto)/i.test(lower);
        const isCertification = /certificat|certificate|ce-ivd|gmp|halal|friend.of.the.sea|non.gmo|informed.sport|cologne.list|totox/i.test(lower);
        const title = (label && label.length > 3 ? label : fileName).slice(0, 240);
        const objectName = `source-files/${workspaceId}/${moduleKey}/${crypto.randomUUID()}-${safeFilename(fileName)}`;
        stage = "storage_upload";
        const { error: uploadError } = await admin.storage.from(BUCKET).upload(objectName, bytes, { contentType: "application/pdf", upsert: false });
        if (uploadError) throw uploadError;
        storagePath = objectName;

        if (extracted === null) {
          const contentHash = await sha256Bytes(bytes);
          stage = "duplicate_lookup";
          const { data: existing, error: existingError } = await admin.from("nextway_knowledge_documents")
            .select("id,title,approval_status")
            .eq("workspace_id", workspaceId)
            .eq("module_key", moduleKey)
            .eq("content_sha256", contentHash)
            .maybeSingle();
          if (existingError) throw existingError;
          if (existing) {
            const { error: removeError } = await admin.storage.from(BUCKET).remove([objectName]);
            if (removeError) throw removeError;
            storagePath = null;
            duplicates++;
            results.push({ title, status: "duplicate", document_id: existing.id, source_url: pdfUrl });
            continue;
          }

          stage = "document_insert";
          const { data: document, error: insertError } = await admin.from("nextway_knowledge_documents").insert({
            workspace_id: workspaceId,
            module_key: moduleKey,
            title,
            source_type: "official_document",
            source_reference: pdfUrl,
            storage_path: objectName,
            language_code: languageCode,
            material_kind: isProductSheet ? "product_sheet" : "general",
            product_name: productName,
            topic_key: isCertification ? "certification" : "product-document",
            audience_type: audienceType,
            market_code: marketCode,
            rights_status: "unverified",
            approval_status: "pending",
            content_sha256: contentHash,
            uploaded_by: authData.user.id,
            extraction_status: "unavailable",
            extraction_note: "PDF originale archiviato. Il file non contiene testo estraibile; OCR non eseguito. Nessun contenuto è stato indicizzato.",
          }).select("id").single();
          if (insertError?.code === "23505") {
            const { data: raced, error: raceError } = await admin.from("nextway_knowledge_documents")
              .select("id,title,approval_status")
              .eq("workspace_id", workspaceId)
              .eq("module_key", moduleKey)
              .eq("content_sha256", contentHash)
              .maybeSingle();
            if (raceError) throw raceError;
            if (raced) {
              const { error: removeError } = await admin.storage.from(BUCKET).remove([objectName]);
              if (removeError) throw removeError;
              storagePath = null;
              duplicates++;
              results.push({ title, status: "duplicate", document_id: raced.id, source_url: pdfUrl });
              continue;
            }
          }
          if (insertError || !document) throw insertError ?? new Error("Documento senza testo non archiviato.");
          storagePath = null;
          imported++;
          results.push({
            title, status: "pending", document_id: document.id, source_url: pdfUrl,
            material_kind: isProductSheet ? "product_sheet" : "general",
            certification: isCertification, extraction_status: "unavailable",
            indexed: false, chunk_count: 0,
          });
          continue;
        }

        stage = "knowledge_ingest";
        const ingestResponse = await fetch(`${supabaseUrl}/functions/v1/nextway-knowledge-ingest`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, apikey: publicKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            workspace_id: workspaceId, module_key: moduleKey, title,
            source_type: "official_document", language_code: languageCode,
            source_reference: pdfUrl, version_label: null, material_kind: isProductSheet ? "product_sheet" : "general",
            product_name: productName, topic_key: isCertification ? "certification" : "product-document",
            audience_type: audienceType, market_code: marketCode, content: extracted,
          }),
        });
        const ingestResult = await ingestResponse.json().catch(() => ({}));
        if (!ingestResponse.ok || !ingestResult.success) throw new Error(ingestResult.error || `Indicizzazione HTTP ${ingestResponse.status}.`);
        if (ingestResult.duplicate) {
          await admin.storage.from(BUCKET).remove([objectName]); storagePath = null; duplicates++;
          results.push({ title, status: "duplicate", document_id: ingestResult.document_id, source_url: pdfUrl });
        } else {
          const { error: linkError } = await admin.from("nextway_knowledge_documents").update({ storage_path: objectName }).eq("id", ingestResult.document_id);
          if (linkError) {
            await admin.from("nextway_knowledge_documents").delete().eq("id", ingestResult.document_id);
            throw linkError;
          }
          storagePath = null; imported++;
          results.push({ title, status: "pending", document_id: ingestResult.document_id, source_url: pdfUrl, material_kind: isProductSheet ? "product_sheet" : "general", certification: isCertification });
        }
      } catch (error) {
        if (storagePath) await admin.storage.from(BUCKET).remove([storagePath]);
        const diagnostic = normalizeError(error);
        const diagnosticId = crypto.randomUUID();
        console.error("[nextway-knowledge-source-import] document_failed", JSON.stringify({ diagnosticId, stage, code: diagnostic.code, name: diagnostic.name, message: diagnostic.message }));
        results.push({ title: label, status: "error", error: diagnostic.message || "Errore importazione", diagnostic_id: diagnosticId, stage, source_url: pdfUrl });
      }
    }
    return respond({ success: true, found: candidates.size, processed: discovered.length, imported, duplicates, documents: results, truncated: candidates.size > MAX_PDFS_PER_RUN }, 200, origin);
  } catch (error) {
    const diagnostic = normalizeError(error);
    const diagnosticId = crypto.randomUUID();
    console.error("[nextway-knowledge-source-import] request_failed", JSON.stringify({ diagnosticId, stage, code: diagnostic.code, name: diagnostic.name, message: diagnostic.message }));
    return respond({ error: "Importazione non completata.", stage, diagnostic_id: diagnosticId }, 500, origin);
  }
});
