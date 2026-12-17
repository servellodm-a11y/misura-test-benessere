import { createClient } from "npm:@supabase/supabase-js@2";

const allowedOrigins = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ??
  "https://misura-test-benessere.netlify.app")
  .split(",").map((value) => value.trim()).filter(Boolean);
const cors = {
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function reply(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json",
      ...(origin && allowedOrigins.includes(origin) ? { "Access-Control-Allow-Origin": origin } : {}) },
  });
}
async function digest(value: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function secret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function clean(value: unknown, max: number) {
  return String(value ?? "").trim().replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return reply({}, 200, origin);
  if (req.method !== "POST") return reply({ error: "Metodo non consentito." }, 405, origin);
  if (origin && !allowedOrigins.includes(origin)) return reply({ error: "Origine non autorizzata." }, 403, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  let serviceKey = Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? "";
  if (secretKeys) {
    try { serviceKey = JSON.parse(secretKeys)?.default ?? serviceKey; } catch { /* use explicit fallback */ }
  }
  const publishable = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ??
    (() => { try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}")?.default ?? ""; } catch { return ""; } })();
  if (!url || !serviceKey || !publishable) return reply({ error: "Servizio di registrazione non configurato." }, 503, origin);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 8192) return reply({ error: "Richiesta troppo grande." }, 413, origin);
    const parsed = JSON.parse(raw);
    if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error("JSON non valido");
    body = parsed;
  } catch { return reply({ error: "Richiesta non valida." }, 400, origin); }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const action = clean(body.action, 32);

  try {
    if (action === "issue_link") {
      const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
      if (!token) return reply({ error: "Autenticazione richiesta." }, 401, origin);
      const caller = createClient(url, publishable, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: auth, error: authError } = await caller.auth.getUser(token);
      if (authError || !auth.user) return reply({ error: "Sessione non valida." }, 401, origin);
      const { data: profile, error: profileError } = await admin.from("profiles")
        .select("role,active").eq("id", auth.user.id).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== "platform_admin" || profile.active !== true) {
        return reply({ error: "Operazione riservata a un amministratore attivo." }, 403, origin);
      }
      const workspaceId = clean(body.workspace_id, 36);
      const companyKey = clean(body.sponsor_company_key, 64).toLowerCase();
      const sponsorCompanyPartnerId = clean(body.sponsor_company_partner_id, 80);
      if (!uuid.test(workspaceId) || !/^[a-z0-9][a-z0-9_-]{1,63}$/.test(companyKey) ||
          sponsorCompanyPartnerId.length < 2) {
        return reply({ error: "Workspace, azienda e codice sponsor sono obbligatori." }, 400, origin);
      }
      const { data: workspace, error: workspaceError } = await admin.from("nextway_workspaces")
        .select("id,status").eq("id", workspaceId).maybeSingle();
      if (workspaceError) throw workspaceError;
      if (!workspace || workspace.status !== "active") return reply({ error: "Workspace non attivo." }, 409, origin);
      const { data: requirement, error: requirementError } = await admin
        .from("nextway_workspace_company_requirements").select("company_key,is_active")
        .eq("workspace_id", workspaceId).eq("company_key", companyKey).maybeSingle();
      if (requirementError) throw requirementError;
      if (!requirement?.is_active) return reply({ error: "Configura prima i requisiti dell’azienda nel workspace." }, 409, origin);

      const rawToken = secret();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data: link, error: insertError } = await admin.from("nextway_partner_registration_links")
        .insert({ token_hash: await digest(rawToken), owner_profile_id: auth.user.id,
          sponsor_profile_id: auth.user.id, workspace_id: workspaceId,
          sponsor_company_key: companyKey, sponsor_company_partner_id: sponsorCompanyPartnerId,
          created_by: auth.user.id, expires_at: expiresAt })
        .select("id,expires_at").single();
      if (insertError) throw insertError;
      const base = clean(Deno.env.get("NEXTWAY_PUBLIC_REGISTRATION_URL"), 500) ||
        "https://misura-test-benessere.netlify.app/nextway-ai.html";
      const registrationUrl = new URL(base);
      registrationUrl.searchParams.set("partner_register", rawToken);
      return reply({ success: true, link_id: link.id, registration_url: registrationUrl.toString(),
        expires_at: link.expires_at }, 200, origin);
    }

    if (action === "submit_registration") {
      const rawToken = clean(body.token, 128);
      const fullName = clean(body.full_name, 160);
      const email = clean(body.email, 254).toLowerCase();
      const phone = clean(body.phone, 40);
      const partnerId = clean(body.company_partner_id, 80);
      if (!/^[a-f0-9]{64}$/.test(rawToken) || fullName.length < 2 ||
          !emailPattern.test(email) || partnerId.length < 2) {
        return reply({ error: "Inserisci nome, email e codice identificativo Zinzino validi." }, 400, origin);
      }
      const { data: link, error: linkError } = await admin.from("nextway_partner_registration_links")
        .select("id,owner_profile_id,sponsor_profile_id,workspace_id,sponsor_company_key,sponsor_company_partner_id,expires_at,revoked_at")
        .eq("token_hash", await digest(rawToken)).maybeSingle();
      if (linkError) throw linkError;
      if (!link || link.revoked_at || (link.expires_at && new Date(link.expires_at).getTime() <= Date.now())) {
        return reply({ error: "Link non valido, scaduto o revocato. Contatta il tuo referente." }, 404, origin);
      }
      if (link.sponsor_company_key !== "zinzino") {
        return reply({ error: "Questo link non è configurato per la registrazione Zinzino." }, 409, origin);
      }
      const { data: duplicate, error: duplicateError } = await admin.from("nextway_partner_registration_requests")
        .select("id").eq("email", email).in("status", ["pending","approved","provisioning"]).limit(1);
      if (duplicateError) throw duplicateError;
      if (duplicate?.length) return reply({ error: "Esiste già una richiesta attiva per questo indirizzo email." }, 409, origin);
      const { data: request, error: insertError } = await admin.from("nextway_partner_registration_requests")
        .insert({ registration_link_id: link.id, owner_profile_id: link.owner_profile_id,
          sponsor_profile_id: link.sponsor_profile_id, workspace_id: link.workspace_id,
          full_name: fullName, email, phone: phone || null, company_key: link.sponsor_company_key,
          company_partner_id: partnerId, status: "pending" })
        .select("id,status,created_at").single();
      if (insertError) throw insertError;
      return reply({ success: true, request_id: request.id, status: request.status,
        message: "Richiesta ricevuta. Il tuo referente verificherà l’iscrizione Zinzino prima di autorizzare l’account NEXTWAY." }, 201, origin);
    }
    return reply({ error: "Azione non riconosciuta." }, 400, origin);
  } catch (error) {
    console.error("NEXTWAY Partner registration error", error);
    return reply({ error: "Operazione non completata. Riprova più tardi." }, 500, origin);
  }
});
