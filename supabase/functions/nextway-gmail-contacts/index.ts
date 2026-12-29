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
const configuredWorkspaceId = (Deno.env.get("NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID") ?? "").trim();
const testMode = deploymentEnvironment === "test" || deploymentEnvironment === "development";
const validUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin), "Content-Type": "application/json" } });
const validEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const safeUrl = (value: string) => {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    if (url.username || url.password) return "";
    url.hash = "";
    return url.toString().slice(0, 500);
  } catch { return ""; }
};
const contactTypes = new Set(["email", "phone", "whatsapp", "linkedin", "facebook", "instagram", "website", "social_profile"]);
function normalizeContact(type: string, value: string): { display: string; normalized: string } | null {
  const display = value.trim().slice(0, 500);
  if (!display) return null;
  if (type === "email") {
    const normalized = display.toLowerCase();
    return validEmail(normalized) ? { display, normalized } : null;
  }
  if (type === "phone") {
    const normalized = display.replace(/[^0-9+]/g, "");
    const digits = normalized.replace(/\D/g, "");
    return digits.length >= 9 && digits.length <= 15 ? { display, normalized } : null;
  }
  const normalized = safeUrl(display);
  if (!normalized) return null;
  const host = new URL(normalized).hostname.toLowerCase().replace(/^www\./, "");
  if (type === "whatsapp" && !["wa.me", "api.whatsapp.com", "web.whatsapp.com"].includes(host)) return null;
  if (type === "linkedin" && host !== "linkedin.com" && !host.endsWith(".linkedin.com")) return null;
  if (type === "facebook" && host !== "facebook.com" && !host.endsWith(".facebook.com")) return null;
  if (type === "instagram" && host !== "instagram.com" && !host.endsWith(".instagram.com")) return null;
  return { display: normalized, normalized: normalized.toLowerCase().replace(/[?#].*$/, "") };
}
Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (!originAllowed(origin)) return json({ error: "Origin non autorizzata." }, 403, origin);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": responseOrigin(origin) } });
  if (req.method !== "POST") return json({ error: "Metodo non consentito." }, 405, origin);
  const bearer = req.headers.get("Authorization") ?? "", token = bearer.replace(/^Bearer\s+/i, "");
  const url = Deno.env.get("SUPABASE_URL"), key = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  if (!token || !url || !key) return json({ error: "Configurazione NEXTWAY non disponibile." }, 503, origin);
  const client = createClient(url, key, { global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authError } = await client.auth.getUser(token);
  if (authError || !auth.user) return json({ error: "Sessione non valida." }, 401, origin);
  const { data: profile, error: profileError } = await client.from("profiles").select("active").eq("id", auth.user.id).maybeSingle();
  if (profileError || profile?.active !== true) return json({ error: "Account NEXTWAY non attivo." }, 403, origin);
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "list");
  if (action === "list_leads") {
    if (!validUuid(configuredWorkspaceId)) return json({ error: "Workspace Gmail Contacts non configurato." }, 503, origin);
    let leadsQuery = client.from("nextway_leads").select("id,display_name,workspace_id")
      .eq("owner_profile_id", auth.user.id).eq("workspace_id", configuredWorkspaceId)
      .is("archived_at", null);
    leadsQuery = testMode ? leadsQuery.eq("is_test", true) : leadsQuery.or("is_test.is.null,is_test.eq.false");
    const { data, error } = await leadsQuery.order("updated_at", { ascending: false }).limit(200);
    if (error) return json({ error: "Impossibile caricare i Lead attivi." }, 503, origin);
    return json({ leads: data || [] }, 200, origin);
  }
  const leadId = typeof body.lead_id === "string" ? body.lead_id : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(leadId)) return json({ error: "Seleziona un Lead valido." }, 400, origin);
  if (!validUuid(configuredWorkspaceId)) return json({ error: "Workspace Gmail Contacts non configurato." }, 503, origin);
  let leadQuery = client.from("nextway_leads").select("id,workspace_id")
    .eq("id", leadId).eq("owner_profile_id", auth.user.id)
    .eq("workspace_id", configuredWorkspaceId).is("archived_at", null);
  leadQuery = testMode ? leadQuery.eq("is_test", true) : leadQuery.or("is_test.is.null,is_test.eq.false");
  const { data: lead, error: leadError } = await leadQuery.maybeSingle();
  if (leadError || !lead) return json({ error: "Lead non trovato o non autorizzato." }, 404, origin);
  if (action === "list") {
    const { data, error } = await client.from("nextway_contact_points")
      .select("id,contact_type,display_value,verification_status,source_type,source_url,source_title,created_at")
      .eq("lead_id", leadId).eq("owner_profile_id", auth.user.id)
      .order("contact_type", { ascending: true }).order("created_at", { ascending: true }).limit(100);
    if (error) return json({ error: "Impossibile leggere i recapiti del Lead." }, 503, origin);
    return json({ contacts: data || [] }, 200, origin);
  }
  if (action === "add") {
    const type = String(body.contact_type || "email");
    if (!contactTypes.has(type)) return json({ error: "Tipo di recapito non valido." }, 400, origin);
    const normalized = normalizeContact(type, String(body.value || body.email || ""));
    if (!normalized) return json({ error: type === "email" ? "Indirizzo email non valido." : "Recapito non valido per il tipo selezionato." }, 400, origin);
    const sourceUrl = body.source_url ? safeUrl(String(body.source_url)) : null;
    if (body.source_url && !sourceUrl) return json({ error: "URL della fonte non valido." }, 400, origin);
    const { data: existing, error: existingError } = await client.from("nextway_contact_points")
      .select("id").eq("owner_profile_id", auth.user.id).eq("lead_id", leadId)
      .eq("contact_type", type).eq("normalized_value", normalized.normalized).maybeSingle();
    if (existingError) return json({ error: "Verifica duplicati recapiti non disponibile." }, 503, origin);
    if (existing?.id) {
      const { data, error } = await client.from("nextway_contact_points").update({
        display_value: normalized.display, source_type: "manual", ...(sourceUrl ? { source_url: sourceUrl } : {}),
        verification_status: "verified", verified_at: new Date().toISOString(), verified_by: auth.user.id,
        updated_at: new Date().toISOString()
      }).eq("id", existing.id).eq("owner_profile_id", auth.user.id).select("id").single();
      if (error) return json({ error: "Aggiornamento recapito non riuscito." }, 503, origin);
      return json({ updated: true, contact_id: data.id }, 200, origin);
    }
    const { data, error } = await client.from("nextway_contact_points").insert({
      owner_profile_id: auth.user.id, workspace_id: lead.workspace_id, lead_id: leadId,
      contact_type: type, display_value: normalized.display, normalized_value: normalized.normalized,
      source_type: "manual", source_url: sourceUrl, verification_status: "verified",
      verified_at: new Date().toISOString(), verified_by: auth.user.id
    }).select("id").single();
    if (error?.code === "23505") return json({ error: "Questo recapito è già associato al Lead." }, 409, origin);
    if (error) return json({ error: "Salvataggio recapito non riuscito." }, 503, origin);
    return json({ contact_id: data.id }, 200, origin);
  }
  if (action === "verify" || action === "reject") {
    const contactId = String(body.contact_id || "");
    const status = action === "verify" ? "verified" : "rejected";
    const { data, error } = await client.from("nextway_contact_points").update({
      verification_status: status, verified_at: status === "verified" ? new Date().toISOString() : null,
      verified_by: auth.user.id, updated_at: new Date().toISOString()
    }).eq("id", contactId).eq("lead_id", leadId).eq("owner_profile_id", auth.user.id).select("id").maybeSingle();
    if (error) return json({ error: "Aggiornamento verifica recapito non riuscito." }, 503, origin);
    if (!data) return json({ error: "Recapito non trovato." }, 404, origin);
    return json({ updated: true, verification_status: status }, 200, origin);
  }
  if (action === "remove") {
    const contactId = String(body.contact_id || "");
    const { data, error } = await client.from("nextway_contact_points").delete().eq("id", contactId).eq("lead_id", leadId).eq("owner_profile_id", auth.user.id).select("id").maybeSingle();
    if (error) return json({ error: "Rimozione recapito non riuscita." }, 503, origin);
    if (!data) return json({ error: "Recapito non trovato." }, 404, origin);
    return json({ removed: true }, 200, origin);
  }
  return json({ error: "Azione non valida." }, 400, origin);
});
