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
const sha256 = async (value: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), b => b.toString(16).padStart(2, "0")).join("");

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
  } catch { console.error("[linkedin-schedule] Supabase secret-key map is invalid JSON"); }
  const service = (defaultSecretKey || Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!token || !url || !publishable || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);

  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return json({ error: "Richiesta non valida." }, 400, origin); }
  const action = typeof payload.action === "string" ? payload.action : "";
  const owner = auth.user.id;

  if (action === "list") {
    const { data, error } = await admin.from("nextway_linkedin_scheduled_posts").select("id,content,scheduled_at,timezone,status,approved_at,scheduled_publish_authorized_at,attempt_count,linkedin_post_id,published_at,last_error_code,created_at,updated_at").eq("owner_profile_id", owner).order("scheduled_at", { ascending: true }).limit(100);
    if (error) return json({ error: "Impossibile leggere il calendario LinkedIn." }, 503, origin);
    return json({ posts: data ?? [] }, 200, origin);
  }

  if (action === "cancel") {
    const id = typeof payload.id === "string" ? payload.id : "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Identificativo del post non valido." }, 400, origin);
    const { data, error } = await admin.from("nextway_linkedin_scheduled_posts").update({ status: "cancelled", updated_at: new Date().toISOString() }).eq("id", id).eq("owner_profile_id", owner).in("status", ["draft", "scheduled", "failed"]).select("id,status").maybeSingle();
    if (error) return json({ error: "Impossibile annullare il post." }, 503, origin);
    if (!data) return json({ error: "Post non trovato o non annullabile." }, 409, origin);
    return json({ post: data }, 200, origin);
  }

  if (action !== "save_draft" && action !== "schedule") return json({ error: "Operazione non supportata." }, 400, origin);
  const content = typeof payload.content === "string" ? payload.content.trim() : "";
  if (!content || content.length > 3000) return json({ error: "Il testo deve contenere da 1 a 3.000 caratteri." }, 400, origin);
  const timezone = typeof payload.timezone === "string" && payload.timezone.length <= 64 ? payload.timezone : "Europe/Rome";
  try { new Intl.DateTimeFormat("it-IT", { timeZone: timezone }).format(new Date()); } catch { return json({ error: "Fuso orario non valido." }, 400, origin); }

  const idempotencyKey = typeof payload.idempotency_key === "string" && /^[A-Za-z0-9._:-]{1,160}$/.test(payload.idempotency_key) ? payload.idempotency_key : crypto.randomUUID();
  const contentHash = await sha256(content);
  const now = new Date().toISOString();
  let row: Record<string, unknown> = {
    owner_profile_id: owner,
    content,
    content_sha256: contentHash,
    scheduled_at: now,
    timezone,
    status: "draft",
    approved_by: null,
    approved_at: null,
    scheduled_publish_authorized_by: null,
    scheduled_publish_authorized_at: null,
    idempotency_key: idempotencyKey,
    updated_at: now
  };

  if (action === "schedule") {
    if (payload.confirm_content_approval !== true || payload.confirm_scheduled_publish !== true) return json({ error: "Per programmare servono due conferme esplicite: approvazione del contenuto e autorizzazione alla pubblicazione programmata." }, 400, origin);
    const scheduledAt = typeof payload.scheduled_at === "string" ? new Date(payload.scheduled_at) : new Date(NaN);
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() + 60_000 || scheduledAt.getTime() > Date.now() + 365 * 24 * 60 * 60 * 1000) return json({ error: "Scegli una data futura, almeno un minuto da adesso e non oltre un anno." }, 400, origin);
    row = { ...row, idempotency_key: "schedule-" + await sha256(owner + "\n" + scheduledAt.toISOString() + "\n" + content), scheduled_at: scheduledAt.toISOString(), status: "scheduled", approved_by: owner, approved_at: now, scheduled_publish_authorized_by: owner, scheduled_publish_authorized_at: now };
  }

  const { data, error } = await admin.from("nextway_linkedin_scheduled_posts").insert(row).select("id,content,scheduled_at,timezone,status,approved_at,scheduled_publish_authorized_at,created_at").single();
  if (error) {
    if (error.code === "23505") return json({ error: "Questa richiesta risulta già registrata. Aggiorna il calendario prima di riprovare." }, 409, origin);
    console.error("[linkedin-schedule] Database write failed:", error.code || "database_error");
    return json({ error: "Non è stato possibile salvare il post programmato." }, 503, origin);
  }
  return json({ post: data }, 200, origin);
});
