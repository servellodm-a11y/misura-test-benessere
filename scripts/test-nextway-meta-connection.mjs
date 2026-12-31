import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = [
  "nextway-ai.html",
  "nextway-meta-connection.js",
  "supabase/functions/nextway-meta-oauth-start/index.ts",
  "supabase/functions/nextway-meta-oauth-callback/index.ts",
  "supabase/functions/nextway-meta-oauth-status/index.ts",
  "supabase/functions/nextway-meta-content-preview/index.ts",
  "supabase/migrations/20261221150000_nextway_meta_page_instagram_oauth.sql",
  "supabase/config.toml"
];
const [html, ui, start, callback, status, contentPreview, migration, config] = await Promise.all(
  files.map(path => readFile(new URL("../" + path, import.meta.url), "utf8"))
);

assert.match(html, /src="\/nextway-meta-connection\.js"/);
assert.match(html, /src:"\/nextway-meta-connection\.js"/);
assert.match(ui, /nextway-meta-oauth-start/);
assert.match(ui, /nextway-meta-oauth-status/);
assert.match(ui, /nextway-meta-content-preview/);
assert.match(ui, /Mostra ultimi contenuti/);
assert.match(ui, /nessun contenuto viene salvato/);
assert.match(ui, /window\.location\.assign\(data\.authorization_url\)/);
assert.match(ui, /Facebook Page e Instagram professionale/);
assert.match(ui, /Stato operativo dei canali social/);
assert.match(ui, /Facebook · profilo personale/);
assert.match(ui, /LinkedIn · profilo personale/);
assert.match(ui, /Instagram · account professionale/);
assert.match(ui, /Instagram · account personale consumer/);
assert.match(ui, /Collegato · sola lettura/);
assert.match(ui, /Pubblicazione: manuale/);
assert.match(ui, /Gestione manuale/);
assert.match(ui, /noopener noreferrer/);
assert.match(ui, /profilo Facebook personale/);
assert.match(ui, /account Instagram consumer/);
assert.match(ui, /non salva post, non modifica contenuti, non pubblica e non legge messaggi/);

assert.match(start, /auth\.getUser\(token\)/);
assert.match(start, /profile\?\.active !== true/);
assert.match(start, /nextway_meta_oauth_states/);
assert.match(start, /await sha256\(state\)/);
assert.match(start, /NEXTWAY_META_LOGIN_CONFIG_ID/);
assert.match(start, /config_id/);
assert.match(callback, /grantedScopes/);
assert.doesNotMatch(start, /pages_manage_posts|instagram_content_publish/);
assert.match(start, /https:\/\/www\.facebook\.com\//);

assert.match(callback, /consumed_at: nowIso/);
assert.match(callback, /\.is\("consumed_at", null\)/);
assert.match(callback, /AES-GCM/);
assert.match(callback, /NEXTWAY_META_TOKEN_ENCRYPTION_KEY/);
assert.match(callback, /https:\/\/graph\.facebook\.com/);
assert.match(callback, /appsecret_proof/);
assert.match(callback, /instagram_business_account/);
assert.match(callback, /asset_type: "facebook_page"/);
assert.match(callback, /asset_type: "instagram_professional"/);
assert.match(callback, /nextway_meta_assets/);
assert.doesNotMatch(callback, /return json\(.*access_token/s);
assert.doesNotMatch(callback, /console\.log\(.*token/i);

assert.match(status, /auth\.getUser\(token\)/);
assert.match(status, /select\("meta_user_id,display_name,token_expires_at,granted_scopes,connected_at,updated_at"\)/);
assert.match(status, /select\("id,asset_type,external_id,name,username,parent_page_id,page_tasks,discovered_at,updated_at"\)/);
assert.doesNotMatch(status, /access_token_ciphertext|access_token_iv/);
assert.match(contentPreview, /auth\.getUser/);
assert.match(contentPreview, /owner_profile_id/);
assert.match(contentPreview, /AES-GCM/);
assert.match(contentPreview, /appsecret_proof/);
assert.match(contentPreview, /graph\.facebook\.com/);
assert.match(contentPreview, /redirect: "error"/);
assert.match(contentPreview, /stored: false/);
assert.match(contentPreview, /slice\(0, 25\)/);
assert.doesNotMatch(contentPreview, /pages_manage_posts|instagram_content_publish|nextway_evidence|nextway_leads/i);

assert.match(migration, /nextway_meta_oauth_states/);
assert.match(migration, /nextway_meta_connections/);
assert.match(migration, /nextway_meta_assets/);
assert.match(migration, /access_token_ciphertext/);
assert.match(migration, /enable row level security/);
assert.match(migration, /revoke all .* from public, anon, authenticated/i);
assert.match(migration, /grant all .* to service_role/i);
assert.match(config, /\[functions\.nextway-meta-oauth-start\]\s+verify_jwt = true/);
assert.match(config, /\[functions\.nextway-meta-oauth-callback\]\s+verify_jwt = false/);
assert.match(config, /\[functions\.nextway-meta-oauth-status\]\s+verify_jwt = true/);\nassert.match(config, /\[functions\.nextway-meta-webhook\]\s+verify_jwt = false/);\nassert.match(await readFile(new URL("../supabase/functions/nextway-meta-webhook/index.ts", import.meta.url), "utf8"), /verifyMetaSignature\(rawBody, signature, APP_SECRET\)/);

console.log("NEXTWAY Meta: OAuth, server-only encrypted tokens, managed asset discovery and authenticated read-only content preview contract verified.");
