import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const expectedScopes = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/gmail.send",
];
function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(value.byteLength);
  new Uint8Array(copy).set(value);
  return copy;
}
const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (value: string) => Uint8Array.from(atob(value), char => char.charCodeAt(0));
const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value))));
}
function redirect(result: string) {
  const target = Deno.env.get("NEXTWAY_GMAIL_SEND_RETURN_URL");
  if (!target) return new Response("Gmail OAuth callback processed. Return URL is not configured.", { status: 503 });
  const url = new URL(target);
  url.searchParams.set("gmail_send_oauth", result);
  return Response.redirect(url.toString(), 303);
}
async function encryptRefreshToken(value: string, keyBytes: Uint8Array) {
  const key = await crypto.subtle.importKey("raw", toArrayBuffer(keyBytes), { name: "AES-GCM" }, false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(value));
  return { ciphertext: base64(new Uint8Array(ciphertext)), iv: base64(iv) };
}

Deno.serve(async req => {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const params = new URL(req.url).searchParams;
  const state = params.get("state") ?? "";
  if (!state || state.length > 256) return redirect("authorization_state_invalid");

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const secretKeys = (() => {
    try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}"); } catch { return {}; }
  })();
  const serviceKey = Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ??
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? secretKeys.default;
  const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
  const redirectUri = Deno.env.get("NEXTWAY_GMAIL_SEND_REDIRECT_URI");
  const encryptionSecret = Deno.env.get("NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY");
  if (!supabaseUrl || !serviceKey || !clientId || !clientSecret || !redirectUri || !encryptionSecret) {
    return redirect("server_configuration_missing");
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: states, error: stateError } = await admin.rpc("nextway_gmail_consume_send_oauth_state", {
    p_state_sha256: await sha256(state),
  });
  const stateRow = Array.isArray(states) ? states[0] : null;
  if (stateError || !stateRow?.owner_profile_id || !stateRow?.workspace_id ||
      stateRow.redirect_uri !== redirectUri ||
      JSON.stringify(stateRow.requested_scopes) !== JSON.stringify(expectedScopes)) {
    return redirect("authorization_state_invalid");
  }
  if (params.has("error")) return redirect("authorization_denied");
  const code = params.get("code") ?? "";
  if (!code || code.length > 4096) return redirect("authorization_code_missing");

  let keyBytes: Uint8Array;
  try { keyBytes = fromBase64(encryptionSecret); } catch { return redirect("server_encryption_key_invalid"); }
  if (keyBytes.length !== 32) return redirect("server_encryption_key_invalid");

  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || typeof tokens.access_token !== "string" ||
        typeof tokens.refresh_token !== "string" || typeof tokens.scope !== "string") {
      return redirect("google_token_exchange_failed");
    }
    const grantedScopes = tokens.scope.split(" ").filter(Boolean);
    if (expectedScopes.some(scope => !grantedScopes.includes(scope)) ||
        grantedScopes.some((scope: string) => !expectedScopes.includes(scope))) {
      return redirect("google_scope_mismatch");
    }

    const identityResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: "Bearer " + tokens.access_token },
    });
    const identity = await identityResponse.json();
    if (!identityResponse.ok || typeof identity.sub !== "string" ||
        typeof identity.email !== "string" || identity.email_verified !== true ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity.email)) {
      return redirect("google_identity_unverified");
    }

    const encrypted = await encryptRefreshToken(tokens.refresh_token, keyBytes);
    const { data: accountId, error: saveError } = await admin.rpc("nextway_gmail_store_send_connection", {
      p_workspace_id: stateRow.workspace_id,
      p_owner_profile_id: stateRow.owner_profile_id,
      p_provider_subject: identity.sub,
      p_email: identity.email.toLowerCase(),
      p_granted_scopes: expectedScopes,
      p_refresh_token_ciphertext: encrypted.ciphertext,
      p_refresh_token_iv: encrypted.iv,
    });
    if (saveError || !accountId) return redirect("connection_storage_failed");
    return redirect("connected_send_authorized");
  } catch {
    return redirect("authorization_processing_failed");
  }
});
