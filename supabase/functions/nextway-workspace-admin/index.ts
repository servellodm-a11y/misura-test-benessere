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

const keyPattern = /^[a-z0-9][a-z0-9_-]{1,79}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Workspace commercial seed includes the structured Customer/Partner catalog (~183 KB).
// Keep the request ceiling above the 250 KB client-side schema limit, with JSON overhead.
const MAX_BODY_BYTES = 300_000;

function respond(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    },
  });
}
function validText(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
}
function validObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
function maskEmail(value: unknown): string | null {
  if (typeof value !== "string" || !value.includes("@")) return null;
  const [local, domain] = value.split("@");
  if (!local || !domain) return null;
  return local.slice(0, 1) + "***@" + domain;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return respond({}, 200, origin);
  if (req.method !== "POST") return respond({ error: "Metodo non consentito" }, 405, origin);
  if (!isAllowedOrigin(origin)) return respond({ error: "Origine non autorizzata" }, 403, origin);

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return respond({ error: "Autenticazione richiesta" }, 401, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  // Compatibilità con il secret store gestito di Supabase e con la chiave legacy NEXTWAY.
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
      publicKey = typeof parsed === "string" ? parsed :
        (parsed.default ?? parsed[Object.keys(parsed)[0]] ?? "");
    } catch { publicKey = publicKey.trim(); }
  }
  publicKey = publicKey || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ||
    Deno.env.get("SUPABASE_ANON_KEY") || "";
  if (!supabaseUrl || !serviceKey || !publicKey) {
    return respond({ error: "Servizio amministrativo non configurato" }, 503, origin);
  }

  const declaredLength = Number(req.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) return respond({ error: "Richiesta troppo grande" }, 413, origin);
  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return respond({ error: "Richiesta troppo grande" }, 413, origin);
    const parsed = JSON.parse(raw);
    if (!validObject(parsed)) throw new Error("JSON");
    body = parsed;
  } catch { return respond({ error: "JSON non valido" }, 400, origin); }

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
    const { data: profile, error: profileError } = await admin.from("profiles")
      .select("role,active").eq("id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "platform_admin" || profile?.active !== true) {
      return respond({ error: "Operazione riservata a un account platform_admin attivo" }, 403, origin);
    }

    const action = body.action;
    if (action === "list_conversion_requests") {
      const { data, error } = await admin.from("nextway_lead_conversion_requests")
        .select("id,lead_id,owner_profile_id,workspace_id,conversion_type,full_name,email,phone,status,review_notes,reviewed_at,created_at,updated_at")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return respond({ success: true, requests: data ?? [] }, 200, origin);
    }
    if (action === "set_profile_active") {
      if (typeof body.user_id !== "string" || !uuidPattern.test(body.user_id) ||
          typeof body.active !== "boolean") {
        return respond({ error: "user_id o stato account non validi" }, 400, origin);
      }
      if (body.user_id === authData.user.id && body.active === false) {
        return respond({ error: "Non puoi sospendere il tuo account amministratore dalla stessa sessione." }, 409, origin);
      }

      const { data: targetProfile, error: targetProfileError } = await admin.from("profiles")
        .select("id,role,active").eq("id", body.user_id).maybeSingle();
      if (targetProfileError) throw targetProfileError;
      if (!targetProfile) return respond({ error: "Profilo non trovato" }, 404, origin);
      if (targetProfile.role === "platform_admin") {
        return respond({ error: "Lo stato degli account platform_admin non può essere modificato da questa procedura." }, 409, origin);
      }

      if (body.active === true) {
        const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(body.user_id);
        if (authUserError || !authUser.user) return respond({ error: "Account Auth non trovato" }, 404, origin);
        if (!authUser.user.email_confirmed_at && !authUser.user.confirmed_at) {
          return respond({ error: "L'utente deve prima confermare il proprio indirizzo email." }, 409, origin);
        }
      }

      const { data: updatedProfile, error: updateProfileError } = await admin.from("profiles")
        .update({ active: body.active })
        .eq("id", body.user_id)
        .select("id,role,active")
        .maybeSingle();
      if (updateProfileError) throw updateProfileError;
      if (!updatedProfile) return respond({ error: "Profilo non aggiornato. Ricarica l'elenco." }, 409, origin);
      return respond({ success: true, profile: updatedProfile }, 200, origin);
    }

    if (action === "list_workspaces") {
      const { data, error } = await admin.from("nextway_workspaces")
        .select("id,workspace_key,name,partner_name,sector,description,website_url,market_country,language_code,status,settings,created_at,updated_at")
        .order("name").limit(200);
      if (error) throw error;
      return respond({ success: true, workspaces: data ?? [] }, 200, origin);
    }

    if (action === "list_profiles") {
      const { data: profiles, error: profilesError } = await admin.from("profiles")
        .select("id,role,full_name")
        .order("full_name", { ascending: true })
        .limit(500);
      if (profilesError) throw profilesError;
      const ids = (profiles ?? []).map((profile) => profile.id).filter(Boolean);
      const names = new Map<string, string>();
      if (ids.length) {
        const { data: partners, error: partnersError } = await admin.from("partner_details")
          .select("profile_id,first_name,last_name")
          .in("profile_id", ids);
        if (partnersError) throw partnersError;
        for (const partner of partners ?? []) {
          const name = [partner.first_name, partner.last_name].filter(Boolean).join(" ").trim();
          if (name) names.set(partner.profile_id, name);
        }
      }
      return respond({
        success: true,
        profiles: (profiles ?? []).map((profile) => ({
          id: profile.id,
          role: profile.role,
          name: String(profile.full_name || names.get(profile.id) || "Profilo senza nome"),
        })),
      }, 200, origin);
    }

    if (action === "list_pending_accounts") {
      const { data: pending, error: pendingError } = await admin.from("profiles")
        .select("id,role,full_name,active")
        .eq("active", false)
        .order("full_name", { ascending: true })
        .limit(200);
      if (pendingError) throw pendingError;
      const accounts = [];
      for (const item of pending ?? []) {
        const { data: authUser, error: authUserError } = await admin.auth.admin.getUserById(item.id);
        if (authUserError) throw authUserError;
        const email = authUser.user?.email ?? null;
        accounts.push({
          id: item.id,
          role: item.role,
          name: String(item.full_name || "Profilo senza nome"),
          masked_email: maskEmail(email),
          email_confirmed: Boolean(authUser.user?.email_confirmed_at || authUser.user?.confirmed_at),
        });
      }
      return respond({ success: true, accounts }, 200, origin);
    }

    if (action === "list_memberships") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) {
        return respond({ error: "workspace_id non valido" }, 400, origin);
      }
      const { data, error } = await admin.from("nextway_workspace_memberships")
        .select("id,workspace_id,user_id,workspace_role,membership_status,invited_by,activated_at,created_at,updated_at")
        .eq("workspace_id", body.workspace_id)
        .order("created_at", { ascending: true })
        .limit(500);
      if (error) throw error;
      return respond({ success: true, memberships: data ?? [] }, 200, origin);
    }

    // Creates or updates a membership record. "invited" is only a database
    // status: this action does not send an email or create an Auth account.
    // Suspension is reversible and is used instead of hard deletion.
    if (action === "set_membership") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id) ||
          typeof body.user_id !== "string" || !uuidPattern.test(body.user_id)) {
        return respond({ error: "workspace_id o user_id non validi" }, 400, origin);
      }
      const allowedRoles = [
        "workspace_owner",
        "workspace_admin",
        "workspace_manager",
        "workspace_member",
        "workspace_viewer",
      ];
      const allowedStatuses = ["invited", "active", "suspended"];
      if (!allowedRoles.includes(String(body.workspace_role)) ||
          !allowedStatuses.includes(String(body.membership_status))) {
        return respond({ error: "Ruolo o stato membership non valido" }, 400, origin);
      }

      const { data: workspace, error: workspaceError } = await admin.from("nextway_workspaces")
        .select("id,status").eq("id", body.workspace_id).maybeSingle();
      if (workspaceError) throw workspaceError;
      if (!workspace) return respond({ error: "Workspace non trovato" }, 404, origin);
      // Bootstrap exception: the authenticated platform_admin may activate
      // only their own first Owner membership while the workspace is still draft.
      // The invited record must already exist; all other active memberships require
      // an active workspace. The partial unique owner index remains authoritative.
      const isBootstrapOwner = body.membership_status === "active" &&
        workspace.status === "draft" &&
        body.workspace_role === "workspace_owner" &&
        body.user_id === authData.user.id;
      if (body.membership_status === "active" &&
          workspace.status !== "active" && !isBootstrapOwner) {
        return respond({ error: "Per attivare questa membership il workspace deve essere attivo. In bozza è consentito solo il bootstrap del proprio Owner." }, 409, origin);
      }

      const { data: targetProfile, error: targetProfileError } = await admin.from("profiles")
        .select("active").eq("id", body.user_id).maybeSingle();
      if (targetProfileError) throw targetProfileError;
      if (!targetProfile || targetProfile.active !== true) {
        return respond({ error: "L'account deve essere approvato da un amministratore prima di assegnare una membership." }, 409, origin);
      }
      const { data: authUser, error: userError } = await admin.auth.admin.getUserById(body.user_id);
      if (userError || !authUser.user) {
        return respond({ error: "Utente NEXTWAY non trovato" }, 404, origin);
      }
      if (body.membership_status === "active" && !authUser.user.email_confirmed_at) {
        return respond({
          error: "L'utente deve prima accettare l'invito e confermare l'indirizzo email."
        }, 409, origin);
      }

      const { data: existing, error: existingError } = await admin.from("nextway_workspace_memberships")
        .select("id,membership_status,activated_at,invited_by")
        .eq("workspace_id", body.workspace_id)
        .eq("user_id", body.user_id)
        .maybeSingle();
      if (existingError) throw existingError;

      if (body.membership_status === "active") {
        if (!existing || !["invited", "active"].includes(existing.membership_status)) {
          return respond({
            error: "Per attivare l'accesso deve esistere una membership invited. Crea prima l'invito."
          }, 409, origin);
        }
        if (isBootstrapOwner && existing.membership_status !== "invited") {
          return respond({
            error: "Il bootstrap Owner richiede una membership Owner in stato invited."
          }, 409, origin);
        }

        // For conversion-created Partners, bind activation to the exact completed
        // conversion and workspace. Manual memberships remain manageable by admins.
        const { data: partnerDetails, error: partnerDetailsError } = await admin
          .from("partner_details")
          .select("nextway_conversion_request_id")
          .eq("profile_id", body.user_id)
          .maybeSingle();
        if (partnerDetailsError) throw partnerDetailsError;

        if (partnerDetails?.nextway_conversion_request_id) {
          const { data: conversionRequest, error: conversionRequestError } = await admin
            .from("nextway_lead_conversion_requests")
            .select("id,workspace_id,status,activation_user_id")
            .eq("id", partnerDetails.nextway_conversion_request_id)
            .maybeSingle();
          if (conversionRequestError) throw conversionRequestError;
          if (!conversionRequest ||
              conversionRequest.status !== "activated" ||
              conversionRequest.activation_user_id !== body.user_id ||
              conversionRequest.workspace_id !== body.workspace_id) {
            return respond({
              error: "La conversione Partner non risulta completata per questo utente e workspace."
            }, 409, origin);
          }
        }
      }

      const membershipStatus = String(body.membership_status);
      const activatedAt = membershipStatus === "active"
        ? (existing?.membership_status === "active" && existing.activated_at
          ? existing.activated_at
          : new Date().toISOString())
        : null;

      const { data, error } = await admin.from("nextway_workspace_memberships").upsert({
        workspace_id: body.workspace_id,
        user_id: body.user_id,
        workspace_role: body.workspace_role,
        membership_status: membershipStatus,
        // Preserve the original inviter when activating or changing an existing membership.
        invited_by: existing?.invited_by ?? authData.user.id,
        activated_at: activatedAt,
        updated_at: new Date().toISOString(),
      }, { onConflict: "workspace_id,user_id" })
        .select("id,workspace_id,user_id,workspace_role,membership_status,invited_by,activated_at,created_at,updated_at")
        .single();

      if (error?.code === "23505") {
        return respond({ error: "Esiste già un owner attivo o invitato per questo workspace. Sospendi o modifica l'owner attuale prima di assegnarne un altro." }, 409, origin);
      }
      if (error) throw error;
      return respond({ success: true, membership: data }, 200, origin);
    }

    if (action === "set_member_permissions") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id) ||
          typeof body.user_id !== "string" || !uuidPattern.test(body.user_id) ||
          typeof body.can_search_leads !== "boolean" ||
          typeof body.can_use_ai_budget !== "boolean" ||
          !Number.isInteger(body.monthly_search_limit) ||
          typeof body.monthly_ai_budget_usd !== "number") {
        return respond({ error: "Permessi o limiti del partner non validi" }, 400, origin);
      }
      const { data, error } = await caller.rpc("nextway_set_workspace_member_permissions", {
        p_workspace_id: body.workspace_id,
        p_user_id: body.user_id,
        p_can_search_leads: body.can_search_leads,
        p_monthly_search_limit: body.monthly_search_limit,
        p_can_use_ai_budget: body.can_use_ai_budget,
        p_monthly_ai_budget_usd: body.monthly_ai_budget_usd,
      });
      if (error) throw error;
      return respond({ success: true, permissions: data }, 200, origin);
    }

    if (action === "list_member_permissions") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) {
        return respond({ error: "workspace_id non valido" }, 400, origin);
      }
      const { data, error } = await caller.from("nextway_workspace_member_permissions")
        .select("workspace_id,user_id,can_search_leads,monthly_search_limit,can_use_ai_budget,monthly_ai_budget_usd,updated_by,updated_at")
        .eq("workspace_id", body.workspace_id)
        .order("user_id", { ascending: true })
        .limit(500);
      if (error) throw error;
      return respond({ success: true, permissions: data ?? [] }, 200, origin);
    }

    if (action === "assign_lead") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id) ||
          typeof body.lead_id !== "string" || !uuidPattern.test(body.lead_id) ||
          typeof body.assigned_to !== "string" || !uuidPattern.test(body.assigned_to)) {
        return respond({ error: "Workspace, Lead o partner destinatario non validi" }, 400, origin);
      }
      const { data, error } = await caller.rpc("nextway_assign_lead", {
        p_workspace_id: body.workspace_id,
        p_lead_id: body.lead_id,
        p_assigned_to: body.assigned_to,
        p_note: typeof body.note === "string" ? body.note.slice(0, 1000) : null,
      });
      if (error) throw error;
      return respond({ success: true, assignment: data }, 200, origin);
    }

    if (action === "list_workspace_leads") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) {
        return respond({ error: "workspace_id non valido" }, 400, origin);
      }
      const { data, error } = await caller.from("nextway_leads")
        .select("id,display_name,category,status,owner_profile_id,created_at")
        .eq("workspace_id", body.workspace_id)
        .is("archived_at", null)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return respond({ success: true, leads: data ?? [] }, 200, origin);
    }

    if (action === "list_lead_assignments") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) {
        return respond({ error: "workspace_id non valido" }, 400, origin);
      }
      const { data, error } = await caller.from("nextway_lead_assignments")
        .select("id,workspace_id,lead_id,assigned_to,assigned_by,status,assigned_at,revoked_at,note")
        .eq("workspace_id", body.workspace_id)
        .order("assigned_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return respond({ success: true, assignments: data ?? [] }, 200, origin);
    }

    if (action === "revoke_lead_assignment") {
      if (typeof body.assignment_id !== "string" || !uuidPattern.test(body.assignment_id)) {
        return respond({ error: "assignment_id non valido" }, 400, origin);
      }
      const { data, error } = await caller.rpc("nextway_revoke_lead_assignment", {
        p_assignment_id: body.assignment_id,
      });
      if (error) throw error;
      return respond({ success: true, revoked: data === true }, 200, origin);
    }

    if (action === "list_documents") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) {
        return respond({ error: "workspace_id non valido" }, 400, origin);
      }
      const { data, error } = await admin.from("nextway_knowledge_documents")
        .select("id,workspace_id,module_key,title,source_type,source_reference,language_code,version_label,valid_from,valid_until,approval_status,content_sha256,uploaded_by,approved_by,approved_at,rejection_reason,created_at,updated_at,material_kind,product_name,ingredient_name,topic_key,audience_type,market_code,doi,authors,publication_date,evidence_scope,evidence_summary,media_url,duration_seconds,rights_status,extraction_status,extraction_note")
        .eq("workspace_id", body.workspace_id)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return respond({ success: true, documents: data ?? [] }, 200, origin);
    }

    if (action === "mark_video_rights_authorized") {
      if (typeof body.document_id !== "string" || !uuidPattern.test(body.document_id)) {
        return respond({ error: "document_id non valido" }, 400, origin);
      }
      const { data: document, error: documentError } = await admin.from("nextway_knowledge_documents")
        .select("id,workspace_id,approval_status,material_kind")
        .eq("id", body.document_id)
        .maybeSingle();
      if (documentError) throw documentError;
      if (!document || document.material_kind !== "video") {
        return respond({ error: "Riferimento video non trovato" }, 404, origin);
      }
      if (document.approval_status !== "pending") {
        return respond({ error: "I diritti possono essere confermati soltanto sui video pending" }, 409, origin);
      }
      const { data: workspace, error: workspaceError } = await admin.from("nextway_workspaces")
        .select("id,status").eq("id", document.workspace_id).maybeSingle();
      if (workspaceError) throw workspaceError;
      if (!workspace || workspace.status === "archived") {
        return respond({ error: "Workspace non trovato o archiviato" }, 409, origin);
      }
      const { data, error } = await admin.from("nextway_knowledge_documents")
        .update({ rights_status: "authorized", updated_at: new Date().toISOString() })
        .eq("id", body.document_id)
        .eq("approval_status", "pending")
        .eq("material_kind", "video")
        .select("id,rights_status,approval_status")
        .maybeSingle();
      if (error) throw error;
      if (!data) return respond({ error: "Il video è stato modificato da un'altra operazione" }, 409, origin);
      return respond({ success: true, document: data }, 200, origin);
    }

    if (action === "approve_document" || action === "reject_document") {
      if (typeof body.document_id !== "string" || !uuidPattern.test(body.document_id)) {
        return respond({ error: "document_id non valido" }, 400, origin);
      }
      const { data: document, error: documentError } = await admin.from("nextway_knowledge_documents")
        .select("id,workspace_id,approval_status,material_kind,rights_status")
        .eq("id", body.document_id)
        .maybeSingle();
      if (documentError) throw documentError;
      if (!document) return respond({ error: "Documento non trovato" }, 404, origin);
      if (document.approval_status !== "pending") {
        return respond({ error: "Solo i documenti in attesa possono essere approvati o respinti" }, 409, origin);
      }
      if (action === "approve_document" && document.material_kind === "video" && document.rights_status !== "authorized") {
        return respond({ error: "Video non approvabile: conferma prima i diritti d'uso." }, 409, origin);
      }

      const { data: workspace, error: workspaceError } = await admin.from("nextway_workspaces")
        .select("id,status").eq("id", document.workspace_id).maybeSingle();
      if (workspaceError) throw workspaceError;
      if (!workspace || workspace.status === "archived") {
        return respond({ error: "Workspace non trovato o archiviato" }, 409, origin);
      }

      const patch = action === "approve_document"
        ? {
            approval_status: "approved",
            approved_by: authData.user.id,
            approved_at: new Date().toISOString(),
            rejection_reason: null,
            updated_at: new Date().toISOString(),
          }
        : {
            approval_status: "rejected",
            approved_by: null,
            approved_at: null,
            rejection_reason: validText(body.reason, 5, 1000) ? body.reason.trim() : null,
            updated_at: new Date().toISOString(),
          };
      if (action === "reject_document" && !patch.rejection_reason) {
        return respond({ error: "Motivo del rifiuto obbligatorio (5-1000 caratteri)" }, 400, origin);
      }

      const { data, error } = await admin.from("nextway_knowledge_documents").update(patch)
        .eq("id", body.document_id)
        .eq("approval_status", "pending")
        .select("id,workspace_id,title,approval_status,approved_by,approved_at,rejection_reason,updated_at")
        .maybeSingle();
      if (error) throw error;
      if (!data) return respond({ error: "Il documento è stato modificato da un'altra operazione. Ricarica l'elenco." }, 409, origin);
      return respond({ success: true, document: data }, 200, origin);
    }

    if (action === "list_prompts" || action === "list_criteria") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) {
        return respond({ error: "workspace_id non valido" }, 400, origin);
      }
      const table = action === "list_prompts" ? "nextway_workspace_prompts" : "nextway_workspace_prospect_criteria";
      const columns = action === "list_prompts"
        ? "id,workspace_id,prompt_key,version,purpose,prompt_body,status,approved_by,approved_at,created_at,updated_at"
        : "id,workspace_id,criteria_key,version,name,description,config,status,approved_by,approved_at,created_at,updated_at";
      const { data, error } = await admin.from(table).select(columns)
        .eq("workspace_id", body.workspace_id).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return respond({ success: true, items: data ?? [] }, 200, origin);
    }

    if (action === "create_workspace") {
      const key = body.workspace_key;
      if (typeof key !== "string" || !keyPattern.test(key) ||
          !validText(body.name, 2, 160)) return respond({ error: "workspace_key o name non validi" }, 400, origin);
      const language = body.language_code ?? "it";
      if (typeof language !== "string" || !/^[a-z]{2}(-[A-Z]{2})?$/.test(language)) {
        return respond({ error: "language_code non valido" }, 400, origin);
      }
      const settings = body.settings ?? {};
      if (!validObject(settings)) return respond({ error: "settings deve essere un oggetto JSON" }, 400, origin);
      const payload = {
        workspace_key: key, name: body.name.trim(),
        partner_name: validText(body.partner_name, 1, 160) ? body.partner_name.trim() : null,
        sector: validText(body.sector, 1, 120) ? body.sector.trim() : null,
        description: validText(body.description, 1, 2000) ? body.description.trim() : null,
        website_url: validText(body.website_url, 1, 500) ? body.website_url.trim() : null,
        market_country: validText(body.market_country, 1, 120) ? body.market_country.trim() : null,
        language_code: language, settings, status: "draft", created_by: authData.user.id,
      };
      const { data, error } = await admin.from("nextway_workspaces").insert(payload)
        .select("id,workspace_key,name,status,created_at").single();
      if (error?.code === "23505") return respond({ error: "workspace_key gia utilizzata" }, 409, origin);
      if (error) throw error;
      return respond({ success: true, workspace: data }, 201, origin);
    }

    if (action === "update_workspace") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) {
        return respond({ error: "workspace_id non valido" }, 400, origin);
      }
      const patch: Record<string, unknown> = {};
      for (const field of ["name", "partner_name", "sector", "description", "website_url", "market_country"]) {
        if (field in body) {
          const value = body[field];
          const max = field === "description" ? 2000 : field === "website_url" ? 500 : field === "name" ? 160 : 120;
          if (value !== null && !validText(value, field === "name" ? 2 : 1, max)) return respond({ error: `Campo ${field} non valido` }, 400, origin);
          patch[field] = typeof value === "string" ? value.trim() : null;
        }
      }
      if ("language_code" in body) {
        if (typeof body.language_code !== "string" || !/^[a-z]{2}(-[A-Z]{2})?$/.test(body.language_code)) return respond({ error: "language_code non valido" }, 400, origin);
        patch.language_code = body.language_code;
      }
      if ("settings" in body) {
        if (!validObject(body.settings)) return respond({ error: "settings non valido" }, 400, origin);
        patch.settings = body.settings;
      }
      if ("status" in body) {
        if (!["draft", "active", "archived"].includes(String(body.status))) return respond({ error: "status non valido" }, 400, origin);
        patch.status = body.status;
      }
      if (!Object.keys(patch).length) return respond({ error: "Nessun campo modificabile" }, 400, origin);
      if (patch.status === "active") {
        const { data: owner, error: ownerError } = await admin
          .from("nextway_workspace_memberships")
          .select("id")
          .eq("workspace_id", body.workspace_id)
          .eq("workspace_role", "workspace_owner")
          .eq("membership_status", "active")
          .limit(1)
          .maybeSingle();
        if (ownerError) throw ownerError;
        if (!owner) {
          return respond({ error: "Impossibile attivare il workspace: assegna prima una membership Owner attiva." }, 409, origin);
        }
      }
      patch.updated_at = new Date().toISOString();
      const { data, error } = await admin.from("nextway_workspaces").update(patch)
        .eq("id", body.workspace_id).select("id,workspace_key,name,status,updated_at").maybeSingle();
      if (error) throw error;
      if (!data) return respond({ error: "Workspace non trovato" }, 404, origin);
      return respond({ success: true, workspace: data }, 200, origin);
    }

    if (action === "save_prompt_draft" || action === "save_criteria_draft") {
      if (typeof body.workspace_id !== "string" || !uuidPattern.test(body.workspace_id)) return respond({ error: "workspace_id non valido" }, 400, origin);
      const { data: workspace, error: workspaceError } = await admin.from("nextway_workspaces")
        .select("id").eq("id", body.workspace_id).maybeSingle();
      if (workspaceError) throw workspaceError;
      if (!workspace) return respond({ error: "Workspace non trovato" }, 404, origin);

      if (action === "save_prompt_draft") {
        if (typeof body.prompt_key !== "string" || !keyPattern.test(body.prompt_key) ||
            !validText(body.purpose, 2, 240) || !validText(body.prompt_body, 1, 50000) ||
            !Number.isInteger(body.version) || Number(body.version) < 1) {
          return respond({ error: "Dati prompt non validi" }, 400, origin);
        }
        const { data, error } = await admin.from("nextway_workspace_prompts").insert({
          workspace_id: body.workspace_id, prompt_key: body.prompt_key, version: Number(body.version),
          purpose: body.purpose.trim(), prompt_body: body.prompt_body.trim(),
          status: "draft", created_by: authData.user.id,
        }).select("id,workspace_id,prompt_key,version,status,created_at").single();
        if (error?.code === "23505") return respond({ error: "Versione prompt gia esistente" }, 409, origin);
        if (error) throw error;
        return respond({ success: true, prompt: data }, 201, origin);
      }

      if (typeof body.criteria_key !== "string" || !keyPattern.test(body.criteria_key) ||
          !validText(body.name, 2, 160) || !Number.isInteger(body.version) || Number(body.version) < 1 ||
          (body.description != null && !validText(body.description, 1, 2000)) ||
          !validObject(body.config ?? {})) return respond({ error: "Dati criteri non validi" }, 400, origin);
      const { data, error } = await admin.from("nextway_workspace_prospect_criteria").insert({
        workspace_id: body.workspace_id, criteria_key: body.criteria_key, version: Number(body.version),
        name: body.name.trim(), description: typeof body.description === "string" ? body.description.trim() : null,
        config: body.config ?? {}, status: "draft", created_by: authData.user.id,
      }).select("id,workspace_id,criteria_key,version,status,created_at").single();
      if (error?.code === "23505") return respond({ error: "Versione criteri gia esistente" }, 409, origin);
      if (error) throw error;
      return respond({ success: true, criteria: data }, 201, origin);
    }

    if (action === "activate_prompt" || action === "activate_criteria" ||
        action === "archive_prompt" || action === "archive_criteria") {
      if (typeof body.item_id !== "string" || !uuidPattern.test(body.item_id)) return respond({ error: "item_id non valido" }, 400, origin);
      const table = action.endsWith("prompt") ? "nextway_workspace_prompts" : "nextway_workspace_prospect_criteria";
      const { data: item, error: itemError } = await admin.from(table)
        .select("id,workspace_id,status").eq("id", body.item_id).maybeSingle();
      if (itemError) throw itemError;
      if (!item) return respond({ error: "Versione non trovata" }, 404, origin);
      if (action.startsWith("activate_")) {
        const rpc = action === "activate_prompt" ? "nextway_activate_workspace_prompt" : "nextway_activate_workspace_criteria";
        const { error } = await admin.rpc(rpc, { p_item_id: body.item_id, p_admin_user_id: authData.user.id });
        if (error) throw error;
        return respond({ success: true, status: "active", item_id: body.item_id }, 200, origin);
      }
      const { data, error } = await admin.from(table).update({ status: "archived", updated_at: new Date().toISOString() })
        .eq("id", body.item_id).neq("status", "active").select("id,status").maybeSingle();
      if (error) throw error;
      if (!data) return respond({ error: "Una versione attiva deve essere sostituita tramite una nuova attivazione approvata" }, 409, origin);
      return respond({ success: true, item: data }, 200, origin);
    }

    return respond({ error: "Azione non supportata" }, 400, origin);
  } catch (error) {
    const details = error && typeof error === "object" ? error as Record<string, unknown> : {};
    console.error("NEXTWAY workspace admin failed", {
      code: typeof details.code === "string" ? details.code.slice(0, 32) : undefined,
      name: typeof details.name === "string" ? details.name.slice(0, 64) : undefined,
    });
    return respond({ error: "Operazione amministrativa non completata" }, 500, origin);
  }
});
