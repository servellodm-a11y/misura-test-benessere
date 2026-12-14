import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const headers = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const allowed = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "https://misura-test-benessere.netlify.app").split(",").map(x => x.trim()).filter(Boolean);
const json = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), { status, headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || "", "Content-Type": "application/json" } });
const validEmail = (value: unknown) => typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
Deno.serve(async req => {
  const origin = req.headers.get("origin") ?? "";
  if (origin && !allowed.includes(origin)) return json({ error: "Origin non autorizzata." }, 403, allowed[0]);
  if (req.method === "OPTIONS") return new Response("ok", { headers: { ...headers, "Access-Control-Allow-Origin": origin || allowed[0] || "" } });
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
    const { data, error } = await client.from("nextway_leads").select("id,display_name").eq("owner_profile_id", auth.user.id).is("archived_at", null).or("is_test.is.null,is_test.eq.false").order("updated_at", { ascending: false }).limit(200);
    if (error) return json({ error: "Impossibile caricare i Lead attivi." }, 503, origin);
    return json({ leads: data || [] }, 200, origin);
  }
  const leadId = typeof body.lead_id === "string" ? body.lead_id : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(leadId)) return json({ error: "Seleziona un Lead valido." }, 400, origin);
  const { data: lead, error: leadError } = await client.from("nextway_leads").select("id").eq("id", leadId).eq("owner_profile_id", auth.user.id).maybeSingle();
  if (leadError || !lead) return json({ error: "Lead non trovato o non autorizzato." }, 404, origin);
  if (action === "list") {
    const { data, error } = await client.from("nextway_lead_email_contacts").select("id,email,created_at").eq("lead_id", leadId).eq("owner_profile_id", auth.user.id).order("created_at", { ascending: true }).limit(20);
    if (error) return json({ error: "Impossibile leggere i recapiti email del Lead." }, 503, origin);
    return json({ contacts: data || [] }, 200, origin);
  }
  if (action === "add") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!validEmail(email)) return json({ error: "Indirizzo email non valido." }, 400, origin);
    const { data, error } = await client.from("nextway_lead_email_contacts").insert({ owner_profile_id: auth.user.id, lead_id: leadId, email }).select("id,email,created_at").single();
    if (error?.code === "23505") return json({ error: "Questo indirizzo è già associato al Lead." }, 409, origin);
    if (error) return json({ error: "Salvataggio recapito non riuscito." }, 503, origin);
    return json({ contact: data }, 200, origin);
  }
  if (action === "remove") {
    const contactId = String(body.contact_id || "");
    const { data, error } = await client.from("nextway_lead_email_contacts").delete().eq("id", contactId).eq("lead_id", leadId).eq("owner_profile_id", auth.user.id).select("id").maybeSingle();
    if (error) return json({ error: "Rimozione recapito non riuscita." }, 503, origin);
    if (!data) return json({ error: "Recapito non trovato." }, 404, origin);
    return json({ removed: true }, 200, origin);
  }
  return json({ error: "Azione non valida." }, 400, origin);
});
