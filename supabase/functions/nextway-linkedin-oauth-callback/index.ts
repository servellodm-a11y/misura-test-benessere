import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const LINKEDIN_ALLOWED_SCOPES = ["openid", "profile", "email", "w_member_social"];
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const fromB64Url = (value: string) => fromB64(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))); }
function toArrayBuffer(value: Uint8Array): ArrayBuffer { const copy = new ArrayBuffer(value.byteLength); new Uint8Array(copy).set(value); return copy; }

const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const allowedOrigins = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim().replace(/\/$/, "")).filter(Boolean))];
const previewOriginAllowed = (origin: string) => /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
function resultPage(result: string) {
  const target = (Deno.env.get("NEXTWAY_LINKEDIN_RETURN_URL") ?? "").trim();
  if (target) {
    try {
      const url = new URL(target);
      const allowed = url.protocol === "https:" && (
        productionMode
          ? !!canonicalOrigin && url.origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
          : (allowedOrigins.includes(url.origin) || previewOriginAllowed(url.origin))
      );
      if (allowed && !url.username && !url.password) {
        url.searchParams.set("linkedin_oauth", result);
        return Response.redirect(url.toString(), 303);
      }
    } catch { /* use the safe local result page */ }
  }
  const labels: Record<string, string> = {
    connected: "Collegamento LinkedIn completato.",
    authorization_failed: "Autorizzazione LinkedIn non completata.",
    authorization_state_invalid: "Richiesta scaduta o non valida. Riprova da NEXTWAY.",
    nextway_account_inactive: "Account NEXTWAY non attivo.",
    server_configuration_missing: "Configurazione server da completare.",
    linkedin_token_exchange_failed: "LinkedIn non ha convalidato il codice di autorizzazione.",
    linkedin_identity_invalid: "Non è stato possibile convalidare l'identità OpenID Connect.",
    connection_storage_failed: "Non è stato possibile salvare il collegamento."
  };
  const html = "<!doctype html><html lang=\"it\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>NEXTWAY AI · LinkedIn</title></head><body style=\"font:16px system-ui;max-width:640px;margin:12vh auto;padding:24px;color:#172033\"><h1>NEXTWAY AI · LinkedIn</h1><p>" + (labels[result] ?? "Operazione non completata.") + "</p><p>Puoi chiudere questa finestra.</p></body></html>";
  const responseHeaders = new Headers();
  responseHeaders.set("content-type", "text/html; charset=UTF-8");
  responseHeaders.set("cache-control", "no-store");
  responseHeaders.set("x-content-type-options", "nosniff");
  return new Response(html, { status: 200, headers: responseHeaders });
}

function decodeJwtPart(value: string) { return JSON.parse(new TextDecoder().decode(fromB64Url(value))); }
async function validateIdToken(idToken: string, clientId: string) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("jwt_format");
  const header = decodeJwtPart(parts[0]);
  const claims = decodeJwtPart(parts[1]);
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("jwt_header");
  const discoveryResponse = await fetch("https://www.linkedin.com/oauth/.well-known/openid-configuration");
  if (!discoveryResponse.ok) throw new Error("oidc_discovery");
  const discovery = await discoveryResponse.json();
  if (discovery.issuer !== "https://www.linkedin.com/oauth" || typeof discovery.jwks_uri !== "string" ||
      new URL(discovery.jwks_uri).hostname !== "www.linkedin.com") throw new Error("oidc_issuer");
  const jwksResponse = await fetch(discovery.jwks_uri);
  if (!jwksResponse.ok) throw new Error("oidc_jwks");
  const jwks = await jwksResponse.json();
  const jwk = (jwks.keys ?? []).find((key: Record<string, unknown>) => key.kid === header.kid && key.kty === "RSA" && (key.use === undefined || key.use === "sig") && (key.alg === undefined || key.alg === "RS256"));
  if (!jwk) throw new Error("oidc_key");
  const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signed = encoder.encode(parts[0] + "." + parts[1]);
  const signature = fromB64Url(parts[2]);
  const validSignature = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, toArrayBuffer(signature), toArrayBuffer(signed));
  if (!validSignature) throw new Error("oidc_signature");
  const now = Math.floor(Date.now() / 1000);
  const audienceOk = claims.aud === clientId || (Array.isArray(claims.aud) && claims.aud.includes(clientId));
  const failedChecks: string[] = [];
  if (claims.iss !== "https://www.linkedin.com/oauth") failedChecks.push("issuer");
  if (!audienceOk) failedChecks.push("audience");
  if (typeof claims.sub !== "string" || !claims.sub) failedChecks.push("subject");
  if (!Number.isInteger(claims.exp) || claims.exp <= now) failedChecks.push("expiration");
  if (!Number.isInteger(claims.iat)) failedChecks.push("issued_at_type");
  else if (claims.iat > now + 60 || now - claims.iat > 15 * 60) failedChecks.push("issued_at_window");
  if (failedChecks.length) {
    console.error("[linkedin-oauth] OIDC claim checks failed:", "failed_checks=" + failedChecks.join(","));
    throw new Error("oidc_claims");
  }
  return claims;
}

async function encryptToken(value: string, keyBytes: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(value));
  return { ciphertext: b64(new Uint8Array(ciphertext)), iv: b64(iv) };
}

Deno.serve(async req => {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const params = new URL(req.url).searchParams;
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  if (!state || params.has("error") || !code) return resultPage("authorization_failed");

  const url = (Deno.env.get("SUPABASE_URL") ?? "").trim();
  const secretMapRaw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  let defaultSecretKey = "";
  try {
    if (secretMapRaw) {
      const parsed = JSON.parse(secretMapRaw);
      if (parsed && typeof parsed.default === "string") defaultSecretKey = parsed.default.trim();
    }
  } catch {
    console.error("[linkedin-oauth] SUPABASE_SECRET_KEYS is present but is not valid JSON");
  }
  const service = (defaultSecretKey || Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  const clientId = (Deno.env.get("NEXTWAY_LINKEDIN_CLIENT_ID") ?? "").trim();
  const clientSecret = (Deno.env.get("NEXTWAY_LINKEDIN_CLIENT_SECRET") ?? "").trim();
  const redirectUri = (Deno.env.get("NEXTWAY_LINKEDIN_REDIRECT_URI") ?? "").trim();
  const encryptionSecret = (Deno.env.get("NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY") ?? "").trim();
  const missing: string[] = [];
  if (!url) missing.push("SUPABASE_URL");
  if (!service) missing.push("Supabase server secret (NEXTWAY_SERVICE_ROLE_KEY / SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEYS.default)");
  if (!clientId) missing.push("NEXTWAY_LINKEDIN_CLIENT_ID");
  if (!clientSecret) missing.push("NEXTWAY_LINKEDIN_CLIENT_SECRET");
  if (!redirectUri) missing.push("NEXTWAY_LINKEDIN_REDIRECT_URI");
  if (!encryptionSecret) missing.push("NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY");
  if (missing.length) {
    console.error("[linkedin-oauth] Missing configuration:", missing.join(", "));
    return resultPage("server_configuration_missing");
  }

  let keyBytes: Uint8Array;
  try { keyBytes = fromB64(encryptionSecret); } catch {
    console.error("[linkedin-oauth] NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY is not valid Base64");
    return resultPage("server_configuration_missing");
  }
  if (keyBytes.length !== 32) {
    console.error("[linkedin-oauth] NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY must decode to exactly 32 bytes; received", keyBytes.length);
    return resultPage("server_configuration_missing");
  }

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const nowIso = new Date().toISOString();
  const { data: stateRow, error: stateError } = await admin.from("nextway_linkedin_oauth_states")
    .update({ consumed_at: nowIso }).eq("state_hash", await sha256(state)).is("consumed_at", null)
    .gt("expires_at", nowIso).select("owner_profile_id").maybeSingle();
  if (stateError || !stateRow?.owner_profile_id) return resultPage("authorization_state_invalid");

  const { data: profile, error: profileError } = await admin.from("profiles").select("active")
    .eq("id", stateRow.owner_profile_id).maybeSingle();
  if (profileError || profile?.active !== true) return resultPage("nextway_account_inactive");

  let identityStage = "id_token_validation";
  try {
    const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri })
    });
    const tokens = await tokenResponse.json().catch(() => ({}));
    const scopeList = typeof tokens.scope === "string" ? tokens.scope.trim().split(/[,\s]+/).filter(Boolean) : [];
    const tokenPayloadValid = typeof tokens.access_token === "string" && typeof tokens.id_token === "string" &&
      typeof tokens.expires_in === "number" && tokens.expires_in > 0 &&
      !scopeList.some((scope: string) => !LINKEDIN_ALLOWED_SCOPES.includes(scope));
    if (!tokenResponse.ok || !tokenPayloadValid) {
      const providerError = typeof tokens.error === "string" ? tokens.error.slice(0, 80) : "invalid_token_response";
      console.error("[linkedin-oauth] LinkedIn token response diagnostics:",
        "http_status=" + tokenResponse.status,
        "provider_error=" + providerError,
        "access_token_type=" + typeof tokens.access_token,
        "id_token_type=" + typeof tokens.id_token,
        "expires_in_type=" + typeof tokens.expires_in,
        "scope_type=" + typeof tokens.scope,
        "scope_count=" + scopeList.length,
        "unexpected_scope_count=" + scopeList.filter((scope: string) => !LINKEDIN_ALLOWED_SCOPES.includes(scope)).length,
        "unexpected_scope_labels=" + scopeList.filter((scope: string) => !LINKEDIN_ALLOWED_SCOPES.includes(scope)).map((scope: string) => scope.replace(/[^A-Za-z0-9._:-]/g, "_").slice(0, 40)).slice(0, 5).join(","));
      return resultPage("linkedin_token_exchange_failed");
    }

    const claims = await validateIdToken(tokens.id_token, clientId);
    identityStage = "userinfo_request";
    const userinfoResponse = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: "Bearer " + tokens.access_token }
    });
    const userinfo = userinfoResponse.ok ? await userinfoResponse.json() : null;
    if (!userinfo || userinfo.sub !== claims.sub) {
      console.error("[linkedin-oauth] Identity mismatch:",
        "userinfo_http_status=" + userinfoResponse.status,
        "userinfo_present=" + Boolean(userinfo),
        "userinfo_sub_present=" + Boolean(userinfo && typeof userinfo.sub === "string"),
        "subject_match=" + Boolean(userinfo && userinfo.sub === claims.sub));
      return resultPage("linkedin_identity_invalid");
    }

    identityStage = "token_encryption";
    const encrypted = await encryptToken(tokens.access_token, keyBytes);
    const grantedScopes = typeof tokens.scope === "string" && tokens.scope.trim()
      ? tokens.scope.trim().split(/[,\s]+/).filter((scope: string) => LINKEDIN_ALLOWED_SCOPES.includes(scope))
      : ["openid", "profile", "email"];
    const { error: saveError } = await admin.from("nextway_linkedin_connections").upsert({
      owner_profile_id: stateRow.owner_profile_id,
      linkedin_subject: claims.sub,
      display_name: typeof userinfo.name === "string" ? userinfo.name.slice(0, 200) : null,
      email: typeof userinfo.email === "string" ? userinfo.email.slice(0, 254) : null,
      email_verified: typeof userinfo.email_verified === "boolean" ? userinfo.email_verified : null,
      picture_url: typeof userinfo.picture === "string" && userinfo.picture.startsWith("https://") ? userinfo.picture.slice(0, 1000) : null,
      access_token_ciphertext: encrypted.ciphertext,
      access_token_iv: encrypted.iv,
      token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      granted_scopes: grantedScopes,
      updated_at: new Date().toISOString()
    }, { onConflict: "owner_profile_id" });
    if (saveError) return resultPage("connection_storage_failed");
    return resultPage("connected");
  } catch (error) {
    const errorCode = error instanceof Error ? error.message.replace(/[^A-Za-z0-9_:-]/g, "_").slice(0, 60) : "unknown";
    console.error("[linkedin-oauth] Identity pipeline failed:", "stage=" + identityStage, "error_code=" + errorCode);
    return resultPage("linkedin_identity_invalid");
  }
});
