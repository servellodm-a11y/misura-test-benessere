import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
function toArrayBuffer(value: Uint8Array): ArrayBuffer { const copy = new ArrayBuffer(value.byteLength); new Uint8Array(copy).set(value); return copy; }
const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (value: string) => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)))); }
const deploymentEnvironment = (Deno.env.get("NEXTWAY_ENVIRONMENT") ?? "").trim().toLowerCase();
const productionMode = deploymentEnvironment !== "test" && deploymentEnvironment !== "development";
const canonicalOrigin = (Deno.env.get("NEXTWAY_CANONICAL_APP_ORIGIN") ?? "").trim().replace(/\/$/, "");
const allowedOrigins = [...new Set((Deno.env.get("NEXTWAY_ALLOWED_ORIGINS") ?? "").split(",").map(x => x.trim().replace(/\/$/, "")).filter(Boolean))];
const previewOriginAllowed = (origin: string) => /^https:\/\/(?:deploy-preview-\d+--misura-test-benessere\.netlify\.app|[a-z0-9-]+\.misura-test-benessere\.pages\.dev)$/.test(origin);
function redirect(result: string) {
  const target = (Deno.env.get("NEXTWAY_GMAIL_RETURN_URL") ?? "").trim();
  if (!target) return new Response("OAuth return URL non configurata.", { status: 503 });
  try {
    const url = new URL(target);
    const allowed = url.protocol === "https:" && (
      productionMode
        ? !!canonicalOrigin && url.origin === canonicalOrigin && allowedOrigins.includes(canonicalOrigin)
        : (allowedOrigins.includes(url.origin) || previewOriginAllowed(url.origin))
    );
    if (!allowed || url.username || url.password) return new Response("OAuth return URL non autorizzata.", { status: 400 });
    url.searchParams.set("gmail_oauth", result);
    return Response.redirect(url.toString(), 303);
  } catch {
    return new Response("OAuth return URL non valida.", { status: 400 });
  }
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
  const state = params.get("state") ?? "", code = params.get("code") ?? "";
  if (!state || !code || params.has("error")) return redirect("authorization_failed");
  const url = Deno.env.get("SUPABASE_URL"), service = (() => {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  try {
    const keys = raw ? JSON.parse(raw) : {};
    if (typeof keys.default === "string" && keys.default.trim()) return keys.default.trim();
  } catch {
    console.error("[gmail-oauth-callback] SUPABASE_SECRET_KEYS is present but is not valid JSON");
  }
  return (Deno.env.get("NEXTWAY_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim();
})();
  const clientId = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID"), clientSecret = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET");
  const redirectUri = Deno.env.get("NEXTWAY_GMAIL_REDIRECT_URI");
  const encryptionSecret = Deno.env.get("NEXTWAY_GMAIL_TOKEN_ENCRYPTION_KEY");
  if (!url || !service || !clientId || !clientSecret || !redirectUri || !encryptionSecret) return redirect("server_configuration_missing");
  let keyBytes: Uint8Array;
  try { keyBytes = fromB64(encryptionSecret); } catch { return redirect("server_configuration_invalid"); }
  if (keyBytes.length !== 32) return redirect("server_configuration_invalid");
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const stateHash = await sha256(state);
  const now = new Date().toISOString();
  const { data: stateRow, error: stateError } = await admin.from("nextway_gmail_oauth_states")
    .update({ consumed_at: now }).eq("state_hash", stateHash).is("consumed_at", null).gt("expires_at", now)
    .select("owner_profile_id").maybeSingle();
  if (stateError || !stateRow?.owner_profile_id) return redirect("authorization_state_invalid");
  const { data: profile, error: profileError } = await admin.from("profiles").select("active").eq("id", stateRow.owner_profile_id).maybeSingle();
  if (profileError || profile?.active !== true) return redirect("nextway_account_inactive");
  try {
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" })
    });
    const tokens = await tokenResponse.json();
    if (!tokenResponse.ok || typeof tokens.access_token !== "string" || typeof tokens.refresh_token !== "string" ||
      typeof tokens.expires_in !== "number" || typeof tokens.scope !== "string" ||
      tokens.scope.split(" ").some((scope: string) => scope !== "https://www.googleapis.com/auth/gmail.readonly") || !tokens.scope.split(" ").includes("https://www.googleapis.com/auth/gmail.readonly")) return redirect("google_token_exchange_failed");
    const profileResponse = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/profile", {
      headers: { Authorization: "Bearer " + tokens.access_token }
    });
    const gmailProfile = await profileResponse.json();
    if (!profileResponse.ok || typeof gmailProfile.emailAddress !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmailProfile.emailAddress)) return redirect("gmail_profile_unavailable");
    const access = await encryptToken(tokens.access_token, keyBytes);
    const refresh = await encryptToken(tokens.refresh_token, keyBytes);
    const { error: saveError } = await admin.from("nextway_gmail_connections").upsert({
      owner_profile_id: stateRow.owner_profile_id,
      google_email: gmailProfile.emailAddress.slice(0, 254),
      access_token_ciphertext: access.ciphertext, access_token_iv: access.iv,
      refresh_token_ciphertext: refresh.ciphertext, refresh_token_iv: refresh.iv,
      token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      granted_scopes: tokens.scope.split(" ").filter((scope: string) => scope === "https://www.googleapis.com/auth/gmail.readonly"),
      updated_at: new Date().toISOString()
    }, { onConflict: "owner_profile_id" });
    if (saveError) return redirect("connection_storage_failed");
    return redirect("connected_read_only");
  } catch {
    return redirect("authorization_failed");
  }
});
