import { createClient } from "npm:@supabase/supabase-js@2";
import { classifyPartnerInvite } from "./invite-lifecycle.mjs";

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

function response(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json",
      ...(origin && isAllowedOrigin(origin) ? { "Access-Control-Allow-Origin": origin } : {}) },
  });
}
function safeErrorCode(error: unknown): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z0-9_-]{1,32}$/.test(code)) {
      return code;
    }
  }
  return "UNCLASSIFIED";
}
function readDefaultKey(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const key = parsed && typeof parsed.default === "string" ? parsed.default : null;
    return key || null;
  } catch {
    return raw.trim() || null;
  }
}

async function findExistingInvite(admin: any, email: string, requestId: string) {
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const match = data.users.find((user: any) =>
      String(user.email ?? "").toLowerCase() === email.toLowerCase() &&
      user.user_metadata?.nextway_conversion_request_id === requestId
    );
    if (match) return match;
    if (data.users.length < 1000) break;
  }
  return null;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return response({}, 200, origin);
  if (req.method !== "POST") return response({ error: "Metodo non consentito" }, 405, origin);
  if (!isAllowedOrigin(origin)) return response({ error: "Origine non autorizzata" }, 403, origin);

  const authorization = req.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return response({ error: "Autenticazione richiesta" }, 401, origin);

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
  const publicKey = readDefaultKey(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")) ??
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !serviceKey || !publicKey) {
    return response({ error: "Provisioning non configurato lato server" }, 503, origin);
  }

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 4096) return response({ error: "Richiesta troppo grande" }, 413, origin);
    const parsed = JSON.parse(raw);
    if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error("JSON non valido");
    body = parsed as Record<string, unknown>;
  } catch {
    return response({ error: "Corpo JSON non valido" }, 400, origin);
  }
  const requestId = String(body.request_id ?? "");
  if (!uuidPattern.test(requestId)) return response({ error: "request_id non valido" }, 400, origin);

  const caller = createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) {
      console.warn("NEXTWAY caller authentication rejected", {
        code: safeErrorCode(authError),
        status: authError && typeof authError === "object" && "status" in authError
          ? (authError as { status?: unknown }).status : null,
      });
      return response({ error: "Sessione non valida" }, 401, origin);
    }
    const { data: profile, error: profileError } = await admin
      .from("profiles").select("role,active").eq("id", authData.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (profile?.role !== "platform_admin" || profile?.active !== true) {
      return response({ error: "Operazione riservata a un account platform_admin attivo" }, 403, origin);
    }

    const claimToken = crypto.randomUUID();
    const { data: claim, error: claimError } = await admin.rpc(
      "nextway_claim_conversion_activation",
      { p_request_id: requestId, p_claim_token: claimToken },
    );
    if (claimError) throw claimError;
    if (claim?.already_activated) {
      return response({ success: true, already_activated: true,
        conversion_type: claim.conversion_type, request_id: requestId }, 200, origin);
    }

    let invitedUserId: string | null = null;
    let inviteCreatedByThisAttempt = false;
    try {
      if (claim.conversion_type === "partner") {
        const email = String(claim.email);
        // Recover an invite created by a previous timed-out attempt, but never attach
        // an unrelated Auth account that happens to use the same email address.
        const existingInvite = await findExistingInvite(admin, email, requestId);
        const inviteMetadata = {
          full_name: String(claim.full_name),
          nextway_conversion_request_id: requestId,
        };

        const inviteAction = classifyPartnerInvite(existingInvite, email, requestId);
        if (inviteAction === "reuse_confirmed") {
          // An already accepted invite is not resent or deleted. The finalizer
          // will bind this exact Auth user to the pending conversion.
          invitedUserId = existingInvite.id;
        } else if (inviteAction === "resend") {
          // Supabase Auth can re-send an invitation to an existing, unconfirmed
          // invitee. Reuse the same user; never create a second identity. Confirm
          // the API returned that exact user and that request metadata survived.
          const { data: resent, error: resendError } = await admin.auth.admin.inviteUserByEmail(
            email,
            { data: inviteMetadata },
          );
          if (resendError || !resent.user || resent.user.id !== existingInvite.id) {
            throw resendError ?? new Error("Reinvio invito non coerente con l'account esistente");
          }
          const { data: refreshed, error: refreshError } =
            await admin.auth.admin.getUserById(existingInvite.id);
          if (refreshError || !refreshed.user ||
              String(refreshed.user.email ?? "").toLowerCase() !== email.toLowerCase() ||
              refreshed.user.user_metadata?.nextway_conversion_request_id !== requestId) {
            throw refreshError ?? new Error("Metadata invito non verificati dopo il reinvio");
          }
          invitedUserId = existingInvite.id;
        } else {
          const { data: invite, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
            email,
            { data: inviteMetadata },
          );
          if (inviteError || !invite.user) throw inviteError ?? new Error("Invito Auth non creato");
          invitedUserId = invite.user.id;
          inviteCreatedByThisAttempt = true;
        }
      } else if (claim.conversion_type !== "customer") {
        throw new Error("Tipo conversione non supportato");
      }

      const { data: finalized, error: finalizeError } = await admin.rpc(
        "nextway_finalize_conversion_activation",
        { p_request_id: requestId, p_claim_token: claimToken,
          p_auth_user_id: invitedUserId },
      );
      if (finalizeError) {
        // Resolve an uncertain network result before any compensating deletion.
        const { data: current, error: currentError } = await admin
          .from("nextway_lead_conversion_requests")
          .select("status,activation_user_id")
          .eq("id", requestId).maybeSingle();
        if (currentError) throw finalizeError;
        if (current?.status === "activated") {
          return response({ success: true, already_activated: true,
            conversion_type: claim.conversion_type, request_id: requestId }, 200, origin);
        }
        // Delete only an invite created by this execution. A recovered invite may
        // belong to an earlier timed-out attempt and must remain available for retry.
        if (invitedUserId && inviteCreatedByThisAttempt) {
          // The invite may have been accepted while finalization was in flight.
          // Never delete an Auth account after its email has been confirmed.
          const { data: cleanupUser, error: cleanupLookupError } =
            await admin.auth.admin.getUserById(invitedUserId);
          if (cleanupLookupError) {
            console.error("Compensating Auth cleanup lookup failed", {
              request_id: requestId,
              code: safeErrorCode(cleanupLookupError),
            });
          } else if (cleanupUser.user && !cleanupUser.user.email_confirmed_at) {
            const { error: deleteError } = await admin.auth.admin.deleteUser(invitedUserId);
            if (deleteError) {
              console.error("Compensating Auth cleanup failed", {
                request_id: requestId,
                code: safeErrorCode(deleteError),
              });
            }
          }
        }
        await admin.rpc("nextway_release_conversion_activation", {
          p_request_id: requestId, p_claim_token: claimToken,
        });
        throw finalizeError;
      }
      return response({ success: true, already_activated: false,
        conversion_type: claim.conversion_type, request_id: requestId,
        auth_user_id: invitedUserId, result: finalized }, 200, origin);
    } catch (error) {
      // Release only our own claim. A completed activation is never reset.
      await admin.rpc("nextway_release_conversion_activation", {
        p_request_id: requestId, p_claim_token: claimToken,
      });
      throw error;
    }
  } catch (error) {
    console.error("NEXTWAY conversion provisioning failed", {
      request_id: requestId,
      code: safeErrorCode(error),
    });
    return response({
      error: "Operazione di provisioning non completata. Verifica lo stato della richiesta prima di riprovare.",
      request_id: requestId,
    }, 500, origin);
  }
});
