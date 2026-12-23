import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const allowed = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim().replace(/\/$/, "")).filter(Boolean))];
const previewOriginAllowed = (origin: string) => /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
const originAllowed = (origin: string) => productionMode
  ? !!canonicalOrigin && origin === canonicalOrigin && allowed.includes(canonicalOrigin)
  : (!origin || allowed.includes(origin) || previewOriginAllowed(origin));
const responseOrigin = (origin: string) => originAllowed(origin) ? (origin || canonicalOrigin || allowed[0] || "") : (canonicalOrigin && allowed.includes(canonicalOrigin) ? canonicalOrigin : allowed[0] || "");
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin), "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
function toArrayBuffer(value: Uint8Array): ArrayBuffer { const copy = new ArrayBuffer(value.byteLength); new Uint8Array(copy).set(value); return copy; }

async function decryptToken(ciphertext: string, iv: string, secret: string) {
  const keyBytes = fromB64(secret);
  if (keyBytes.length !== 32) throw new Error("encryption_key_invalid");
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), "AES-GCM", false, ["decrypt"]);
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: toArrayBuffer(fromB64(iv)) }, key, toArrayBuffer(fromB64(ciphertext)));
  return new TextDecoder().decode(clear);
}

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
  } catch { console.error("[linkedin-publish] SUPABASE_SECRET_KEYS is present but is not valid JSON"); }
  const service = (defaultSecretKey || Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!token || !url || !publishable || !service) return json({ error: "Configurazione NEXTWAY incompleta." }, 503, origin);

  let payload: Record<string, unknown>;
  try { payload = await req.json(); } catch { return json({ error: "Richiesta non valida." }, 400, origin); }
  const text = typeof payload.text === "string" ? payload.text.trim() : "";
  if (payload.confirm !== true) return json({ error: "Conferma esplicita richiesta." }, 400, origin);
  if (!text || text.length > 3000) return json({ error: "Il testo deve contenere da 1 a 3.000 caratteri." }, 400, origin);

  const userClient = createClient(url, publishable, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione NEXTWAY non valida." }, 401, origin);
  const { data: profile, error: profileError } = await userClient.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: connection, error: connectionError } = await admin.from("nextway_linkedin_connections")
    .select("linkedin_subject, access_token_ciphertext, access_token_iv, token_expires_at, granted_scopes")
    .eq("owner_profile_id", auth.user.id).maybeSingle();
  if (connectionError) return json({ error: "Collegamento LinkedIn non disponibile." }, 503, origin);
  if (!connection) return json({ error: "Collega prima il tuo account LinkedIn." }, 409, origin);
  const scopes = Array.isArray(connection.granted_scopes) ? connection.granted_scopes : [];
  if (!scopes.includes("w_member_social")) return json({ error: "Autorizzazione di pubblicazione mancante. Aggiorna le autorizzazioni LinkedIn." }, 403, origin);
  if (!Number.isFinite(Date.parse(connection.token_expires_at)) || Date.parse(connection.token_expires_at) <= Date.now()) return json({ error: "Token LinkedIn scaduto. Ricollega il tuo account." }, 401, origin);

  const encryptionSecret = (Deno.env.get("NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY") ?? "").trim();
  if (!encryptionSecret) return json({ error: "Configurazione di sicurezza LinkedIn incompleta." }, 503, origin);
  let accessToken = "";
  try { accessToken = await decryptToken(connection.access_token_ciphertext, connection.access_token_iv, encryptionSecret); }
  catch {
    console.error("[linkedin-publish] Stored access token could not be decrypted.");
    return json({ error: "Credenziali LinkedIn non leggibili. Ricollega il tuo account." }, 503, origin);
  }
  const subject = String(connection.linkedin_subject ?? "").trim();
  if (!/^[A-Za-z0-9._:-]{1,200}$/.test(subject)) return json({ error: "Identità LinkedIn non valida. Ricollega il tuo account." }, 409, origin);

  const linkedinResponse = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + accessToken,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "Linkedin-Version": "202611"
    },
    body: JSON.stringify({
      author: "urn:li:person:" + subject,
      commentary: text,
      visibility: "PUBLIC",
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false
    })
  });
  if (!linkedinResponse.ok) {
    const status = linkedinResponse.status;
    console.error("[linkedin-publish] LinkedIn rejected post:", "http_status=" + status);
    if (status === 401) return json({ error: "LinkedIn ha rifiutato il token. Ricollega il tuo account." }, 401, origin);
    if (status === 403) return json({ error: "LinkedIn non ha autorizzato questa pubblicazione. Verifica il prodotto Share on LinkedIn e il permesso w_member_social." }, 403, origin);
    if (status === 429) return json({ error: "Limite temporaneo di pubblicazione LinkedIn raggiunto. Riprova più tardi." }, 429, origin);
    return json({ error: "LinkedIn non ha completato la pubblicazione (HTTP " + status + ")." }, 502, origin);
  }
  return json({ published: true, id: linkedinResponse.headers.get("x-restli-id") || "" }, 200, origin);
});
