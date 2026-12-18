import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const fromB64Url = (value: string) => fromB64(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))); }
function toArrayBuffer(value: Uint8Array): ArrayBuffer { const copy = new ArrayBuffer(value.byteLength); new Uint8Array(copy).set(value); return copy; }

function resultPage(result: string) {
  const target = Deno.env.get("NEXTWAY_LINKEDIN_RETURN_URL");
  if (target) {
    try {
      const url = new URL(target);
      if (url.protocol === "https:") {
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
  return new Response("<!doctype html><html lang=\"it\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>NEXTWAY AI · LinkedIn</title><body style=\"font:16px system-ui;max-width:640px;margin:12vh auto;padding:24px;color:#172033\"><h1>NEXTWAY AI · LinkedIn</h1><p>" + (labels[result] ?? "Operazione non completata.") + "</p><p>Puoi chiudere questa finestra.</p></body></html>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

function decodeJwtPart(value: string) { return JSON.parse(new TextDecoder().decode(fromB64Url(value))); }
async function validateIdToken(idToken: string, clientId: string, expectedNonceHash: string) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("jwt_format");
  const header = decodeJwtPart(parts[0]);
  const claims = decodeJwtPart(parts[1]);
  if (header.alg !== "RS256" || typeof header.kid !== "string") throw new Error("jwt_header");
  const discoveryResponse = await fetch("https://www.linkedin.com/oauth/.well-known/openid-configuration");
  if (!discoveryResponse.ok) throw new Error("oidc_discovery");
  const discovery = await discoveryResponse.json();
  if (discovery.issuer !== "https://www.linkedin.com" || typeof discovery.jwks_uri !== "string" ||
      !new URL(discovery.jwks_uri).hostname.endsWith("linkedin.com")) throw new Error("oidc_issuer");
  const jwksResponse = await fetch(discovery.jwks_uri);
  if (!jwksResponse.ok) throw new Error("oidc_jwks");
  const jwks = await jwksResponse.json();
  const jwk = (jwks.keys ?? []).find((key: Record<string, unknown>) => key.kid === header.kid && key.kty === "RSA" && key.use === "sig");
  if (!jwk) throw new Error("oidc_key");
  const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const signed = encoder.encode(parts[0] + "." + parts[1]);
  const signature = fromB64Url(parts[2]);
  const validSignature = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, toArrayBuffer(signature), toArrayBuffer(signed));
  if (!validSignature) throw new Error("oidc_signature");
  const now = Math.floor(Date.now() / 1000);
  const audienceOk = claims.aud === clientId || (Array.isArray(claims.aud) && claims.aud.includes(clientId));
  if (claims.iss !== "https://www.linkedin.com" || !audienceOk || typeof claims.sub !== "string" ||
      !Number.isInteger(claims.exp) || claims.exp <= now || !Number.isInteger(claims.iat) ||
      claims.iat > now + 60 || now - claims.iat > 15 * 60 || typeof claims.nonce !== "string" ||
      await sha256(claims.nonce) !== expectedNonceHash) throw new Error("oidc_claims");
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

  const url = Deno.env.get("SUPABASE_URL");
  const service = Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY");
  const clientId = Deno.env.get("NEXTWAY_LINKEDIN_CLIENT_ID");
  const clientSecret = Deno.env.get("NEXTWAY_LINKEDIN_CLIENT_SECRET");
  const redirectUri = Deno.env.get("NEXTWAY_LINKEDIN_REDIRECT_URI");
  const encryptionSecret = Deno.env.get("NEXTWAY_LINKEDIN_TOKEN_ENCRYPTION_KEY");
  if (!url || !service || !clientId || !clientSecret || !redirectUri || !encryptionSecret) return resultPage("server_configuration_missing");

  let keyBytes: Uint8Array;
  try { keyBytes = fromB64(encryptionSecret); } catch { return resultPage("server_configuration_missing"); }
  if (keyBytes.length !== 32) return resultPage("server_configuration_missing");

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const nowIso = new Date().toISOString();
  const { data: stateRow, error: stateError } = await admin.from("nextway_linkedin_oauth_states")
    .update({ consumed_at: nowIso }).eq("state_hash", await sha256(state)).is("consumed_at", null)
    .gt("expires_at", nowIso).select("owner_profile_id, nonce_hash").maybeSingle();
  if (stateError || !stateRow?.owner_profile_id || !stateRow?.nonce_hash) return resultPage("authorization_state_invalid");

  const { data: profile, error: profileError } = await admin.from("profiles").select("active")
    .eq("id", stateRow.owner_profile_id).maybeSingle();
  if (profileError || profile?.active !== true) return resultPage("nextway_account_inactive");

  try {
    const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri })
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || typeof tokens.access_token !== "string" || typeof tokens.id_token !== "string" ||
        typeof tokens.expires_in !== "number" || tokens.expires_in <= 0 ||
        (typeof tokens.scope === "string" && tokens.scope.split(" ").some((scope: string) => !["openid", "profile", "email"].includes(scope)))) {
      return resultPage("linkedin_token_exchange_failed");
    }

    const claims = await validateIdToken(tokens.id_token, clientId, stateRow.nonce_hash);
    const userinfoResponse = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: "Bearer " + tokens.access_token }
    });
    const userinfo = userinfoResponse.ok ? await userinfoResponse.json() : null;
    if (!userinfo || userinfo.sub !== claims.sub) return resultPage("linkedin_identity_invalid");

    const encrypted = await encryptToken(tokens.access_token, keyBytes);
    const grantedScopes = typeof tokens.scope === "string" && tokens.scope.trim()
      ? tokens.scope.split(" ").filter((scope: string) => ["openid", "profile", "email"].includes(scope))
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
  } catch {
    return resultPage("linkedin_identity_invalid");
  }
});
