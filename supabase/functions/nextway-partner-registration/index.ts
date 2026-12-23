import { createClient } from "npm:@supabase/supabase-js@2";

const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim();
const allowedOrigins = (Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? (productionMode ? "" :
  "https://feat-nextway-company-enrollm.misura-test-benessere.pages.dev"))
  .split(",").map((value) => value.trim()).filter(Boolean);
function isAllowedOrigin(origin: string) {
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "https:") return false;
    if (productionMode) return Boolean(canonicalOrigin && origin === canonicalOrigin && allowedOrigins.includes(origin));
    return allowedOrigins.includes(origin) || parsed.hostname.endsWith(".misura-test-benessere.pages.dev");
  } catch { return false; }
}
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
      ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}) },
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
  if (origin && !isAllowedOrigin(origin)) return reply({ error: "Origine non autorizzata." }, 403, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  let serviceKey = Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (secretKeys) {
    try { serviceKey = JSON.parse(secretKeys)?.default ?? serviceKey; } catch { /* use explicit fallback */ }
  }
  const publishable = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ||
    (() => { try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}")?.default ?? ""; } catch { return ""; } })() ||
    Deno.env.get("SUPABASE_ANON_KEY") || "";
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
      const { error: requirementError } = await admin.from("nextway_workspace_company_requirements")
        .upsert({ workspace_id: workspaceId, company_key: companyKey, company_display_name: "Zinzino",
          requires_partner_id: true, requires_proof_reference: true, is_active: true },
          { onConflict: "workspace_id,company_key" });
      if (requirementError) throw requirementError;
      const base = origin ? new URL("/nextway-partner-register.html", origin).toString() : "";
      if (!base) return reply({ error: "URL di registrazione pubblica non configurato." }, 503, origin);
      const registrationUrl = new URL(base);
      if (!origin || registrationUrl.origin !== origin || !isAllowedOrigin(origin)) {
        return reply({ error: "L’URL di registrazione deve appartenere all’anteprima autorizzata." }, 403, origin);
      }

      const rawToken = secret();
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data: link, error: insertError } = await admin.from("nextway_partner_registration_links")
        .insert({ token_hash: await digest(rawToken), owner_profile_id: auth.user.id,
          sponsor_profile_id: auth.user.id, workspace_id: workspaceId,
          sponsor_company_key: companyKey, sponsor_company_partner_id: sponsorCompanyPartnerId,
          created_by: auth.user.id, expires_at: expiresAt })
        .select("id,expires_at").single();
      if (insertError) throw insertError;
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
        .select("id,owner_profile_id,sponsor_profile_id,workspace_id,sponsor_company_key,sponsor_company_partner_id,expires_at,revoked_at,token_hash")
        .eq("token_hash", await digest(rawToken)).maybeSingle();
      if (linkError) throw linkError;
      if (!link || link.revoked_at || (link.expires_at && new Date(link.expires_at).getTime() <= Date.now())) {
        return reply({ error: "Link non valido, scaduto o revocato. Contatta il tuo referente." }, 404, origin);
      }
      if (link.sponsor_company_key !== "zinzino") {
        return reply({ error: "Questo link non è configurato per la registrazione Zinzino." }, 409, origin);
      }
      const { data: rateAllowed, error: rateError } = await admin.rpc("nextway_consume_partner_registration_rate_limit", {
        p_token_hash: link.token_hash,
        p_limit: 5,
        p_window_seconds: 900
      });
      if (rateError) throw rateError;
      if (rateAllowed !== true) return reply({ error: "Hai raggiunto il limite di richieste per questo link. Riprova tra 15 minuti." }, 429, origin);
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

    if (action === "activate_approved") {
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
      const requestId = clean(body.request_id, 36);
      if (!uuid.test(requestId)) return reply({ error: "Identificativo richiesta non valido." }, 400, origin);
      const inviteRedirect = clean(Deno.env.get("NEXTWAY_PARTNER_INVITE_REDIRECT_URL"), 500) ||
        (origin ? new URL("/nextway-ai.html", origin).toString() : "");
      if (!inviteRedirect) return reply({ error: "URL di destinazione invito non configurato." }, 503, origin);
      let inviteUrl: URL;
      try { inviteUrl = new URL(inviteRedirect); } catch {
        return reply({ error: "URL di destinazione invito non valido." }, 400, origin);
      }
      if (!origin || inviteUrl.origin !== origin || !isAllowedOrigin(origin)) {
        return reply({ error: "L’invito può reindirizzare soltanto all’anteprima autorizzata." }, 403, origin);
      }
      const claimToken = crypto.randomUUID();
      const { data: claim, error: claimError } = await admin.rpc(
        "nextway_claim_partner_registration_activation",
        { p_request_id: requestId, p_claim_token: claimToken },
      );
      if (claimError) throw claimError;
      if (claim?.already_activated) {
        return reply({ success: true, already_activated: true, request_id: requestId,
          auth_user_id: claim.activation_user_id }, 200, origin);
      }

      let invitedUserId: string | null = null;
      let inviteCreatedByThisAttempt = false;
      try {
        let existingUser: any = null;
        for (let page = 1; page <= 10; page++) {
          const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
          if (error) throw error;
          existingUser = data.users.find((user: any) =>
            String(user.email ?? "").toLowerCase() === String(claim.email).toLowerCase());
          if (existingUser || data.users.length < 1000) break;
        }
        const metadata = { full_name: String(claim.full_name),
          nextway_partner_registration_request_id: requestId };
        if (existingUser) {
          if (existingUser.user_metadata?.nextway_partner_registration_request_id !== requestId) {
            throw new Error("Esiste già un account con questa email non associato alla richiesta. Verifica manuale necessaria.");
          }
          if (existingUser.email_confirmed_at) {
            invitedUserId = existingUser.id;
          } else {
            const { data: resent, error: resendError } = await admin.auth.admin.inviteUserByEmail(
              String(claim.email), { data: metadata,
                redirectTo: inviteUrl.toString() },
            );
            if (resendError || !resent.user || resent.user.id !== existingUser.id) {
              throw resendError ?? new Error("Reinvio invito non coerente con l'account esistente.");
            }
            invitedUserId = existingUser.id;
          }
        } else {
          const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
            String(claim.email), { data: metadata,
              redirectTo: inviteRedirect },
          );
          if (inviteError || !invite.user) throw inviteError ?? new Error("Invito Auth non creato.");
          invitedUserId = invite.user.id;
          inviteCreatedByThisAttempt = true;
        }

        const { data: finalized, error: finalizeError } = await admin.rpc(
          "nextway_finalize_partner_registration_activation",
          { p_request_id: requestId, p_claim_token: claimToken, p_auth_user_id: invitedUserId },
        );
        if (finalizeError) {
          const { data: current, error: currentError } = await admin.from("nextway_partner_registration_requests")
            .select("status,activation_user_id").eq("id", requestId).maybeSingle();
          if (currentError) throw finalizeError;
          if (current?.status === "activated") {
            return reply({ success: true, already_activated: true, request_id: requestId,
              auth_user_id: current.activation_user_id }, 200, origin);
          }
          if (invitedUserId && inviteCreatedByThisAttempt) {
            const { data: check } = await admin.auth.admin.getUserById(invitedUserId);
            if (check.user && !check.user.email_confirmed_at) {
              await admin.auth.admin.deleteUser(invitedUserId);
            }
          }
          throw finalizeError;
        }
        return reply({ success: true, already_activated: false, request_id: requestId,
          auth_user_id: invitedUserId, result: finalized }, 200, origin);
      } catch (error) {
        await admin.rpc("nextway_release_partner_registration_activation",
          { p_request_id: requestId, p_claim_token: claimToken });
        throw error;
      }
    }

    if (action === "create_test_partner") {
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
      // This fixture creator is permanently restricted to the dedicated NEXTWAY TEST project.
      if (url !== "https://kwpnigyjwjmiijaaatzr.supabase.co" ||
          !origin.endsWith(".misura-test-benessere.pages.dev")) {
        return reply({ error: "Creazione Partner sintetici consentita soltanto nell’ambiente TEST." }, 403, origin);
      }
      const { data: ownerMembership, error: membershipLookupError } = await admin
        .from("nextway_workspace_memberships").select("workspace_id")
        .eq("user_id", auth.user.id).eq("workspace_role", "workspace_owner")
        .eq("membership_status", "active").limit(1).maybeSingle();
      if (membershipLookupError) throw membershipLookupError;
      if (!ownerMembership?.workspace_id) {
        return reply({ error: "Nessun workspace TEST attivo assegnato all’amministratore." }, 409, origin);
      }
      const { data: workspace, error: workspaceError } = await admin.from("nextway_workspaces")
        .select("id,status").eq("id", ownerMembership.workspace_id).maybeSingle();
      if (workspaceError) throw workspaceError;
      if (!workspace || workspace.status !== "active") return reply({ error: "Workspace TEST non attivo." }, 409, origin);

      const email = `nextway-test-partner-${crypto.randomUUID()}@example.invalid`;
      const fullName = "Partner sintetico NEXTWAY TEST";
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email, password: secret(), email_confirm: true,
        user_metadata: { full_name: fullName, nextway_test_fixture: true },
      });
      if (createError || !created.user) throw createError ?? new Error("Identità TEST non creata.");
      const partnerId = created.user.id;
      try {
        const now = new Date().toISOString();
        const { error: profileUpdateError } = await admin.from("profiles")
          .update({ email, full_name: fullName, role: "partner", active: true, updated_at: now })
          .eq("id", partnerId);
        if (profileUpdateError) throw profileUpdateError;
        const { error: detailsError } = await admin.from("partner_details").insert({
          profile_id: partnerId, first_name: "Partner", last_name: "sintetico TEST",
          sponsor_profile_id: auth.user.id, status: "active",
        });
        if (detailsError) throw detailsError;
        const { error: insertMembershipError } = await admin.from("nextway_workspace_memberships").insert({
          workspace_id: ownerMembership.workspace_id, user_id: partnerId,
          workspace_role: "workspace_member", membership_status: "active",
          invited_by: auth.user.id, activated_at: now,
        });
        if (insertMembershipError) throw insertMembershipError;
      } catch (error) {
        await admin.from("nextway_workspace_memberships").delete().eq("user_id", partnerId);
        await admin.from("partner_details").delete().eq("profile_id", partnerId);
        await admin.auth.admin.deleteUser(partnerId);
        throw error;
      }
      return reply({ success: true, partner_id: partnerId, email,
        message: "Partner sintetico TEST creato senza invio di email. Puoi usarlo per verificare sospensione, disattivazione e riattivazione." }, 201, origin);
    }

    if (action === "list_partner_accounts" || action === "set_partner_access") {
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

      if (action === "list_partner_accounts") {
        const { data: profiles, error: profilesError } = await admin.from("profiles")
          .select("id,email,full_name,role,active,created_at").eq("role", "partner")
          .order("created_at", { ascending: false }).limit(500);
        if (profilesError) throw profilesError;
        const ids = (profiles ?? []).map((item: any) => item.id);
        const [{ data: details, error: detailsError }, { data: memberships, error: membershipsError }] =
          await Promise.all([
            ids.length ? admin.from("partner_details").select("profile_id,first_name,last_name,status,sponsor_profile_id,team_side").in("profile_id", ids) : Promise.resolve({ data: [], error: null }),
            ids.length ? admin.from("nextway_workspace_memberships").select("user_id,workspace_id,membership_status,workspace_role").in("user_id", ids) : Promise.resolve({ data: [], error: null }),
          ]);
        if (detailsError) throw detailsError;
        if (membershipsError) throw membershipsError;
        return reply({ success: true, partners: (profiles ?? []).map((item: any) => ({
          ...item,
          partner_details: (details ?? []).find((d: any) => d.profile_id === item.id) ?? null,
          memberships: (memberships ?? []).filter((m: any) => m.user_id === item.id),
        })) }, 200, origin);
      }

      const partnerId = clean(body.partner_id, 36);
      const operation = clean(body.operation, 24);
      if (!uuid.test(partnerId) || !["suspend", "deactivate", "reactivate"].includes(operation)) {
        return reply({ error: "Partner o operazione non validi." }, 400, origin);
      }
      if (partnerId === auth.user.id) return reply({ error: "Non puoi modificare il tuo account amministratore." }, 403, origin);
      const { data: target, error: targetError } = await admin.from("profiles")
        .select("id,role,active").eq("id", partnerId).maybeSingle();
      if (targetError) throw targetError;
      if (!target || target.role !== "partner") return reply({ error: "Account Partner non trovato." }, 404, origin);
      const now = new Date().toISOString();
      const active = operation === "reactivate";
      const detailStatus = operation === "deactivate" ? "inactive" : (active ? "active" : "suspended");
      // Ban at the Auth layer as well, so an already-open session cannot keep authenticating after suspension.
      if (!active) {
        const { error: banError } = await admin.auth.admin.updateUserById(partnerId, { ban_duration: "876000h" });
        if (banError) throw banError;
      }
      const { error: detailUpdateError } = await admin.from("partner_details")
        .update({ status: detailStatus, updated_at: now }).eq("profile_id", partnerId);
      if (detailUpdateError) throw detailUpdateError;
      const { error: membershipUpdateError } = await admin.from("nextway_workspace_memberships")
        .update({ membership_status: active ? "active" : "suspended",
          ...(active ? { activated_at: now } : {}), updated_at: now }).eq("user_id", partnerId);
      if (membershipUpdateError) throw membershipUpdateError;
      // Flip the profile's global access flag last: partial failures never unlock a Partner prematurely.
      const { error: profileUpdateError } = await admin.from("profiles")
        .update({ active, updated_at: now }).eq("id", partnerId);
      if (profileUpdateError) throw profileUpdateError;
      if (active) {
        const { error: unbanError } = await admin.auth.admin.updateUserById(partnerId, { ban_duration: "none" });
        if (unbanError) throw unbanError;
      }
      return reply({ success: true, partner_id: partnerId, operation, active,
        message: operation === "suspend" ? "Partner bloccato. L'accesso è sospeso e può essere riattivato."
          : operation === "deactivate" ? "Account Partner disattivato. I dati sono conservati e l'accesso è revocato."
          : "Account Partner riattivato." }, 200, origin);
    }

    return reply({ error: "Azione non riconosciuta." }, 400, origin);
  } catch (error) {
    console.error("NEXTWAY Partner registration error", error);
    return reply({ error: "Operazione non completata. Riprova più tardi." }, 500, origin);
  }
});
