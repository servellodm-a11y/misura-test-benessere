import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const paths=[
 "area-personal-branding/index.html",
 "nextway-personal-branding.js",
 "nextway-meta-connection.js",
 "nextway-instagram-unified-connection.js",
 "supabase/functions/nextway-instagram-unified-oauth-start/index.ts",
 "supabase/functions/nextway-instagram-unified-oauth-callback/index.ts",
 "supabase/functions/nextway-instagram-unified-oauth-status/index.ts",
 "supabase/migrations/20261221123354_nextway_instagram_unified_login.sql",
 "supabase/config.toml",
 "nextway-cloud.js"
];
const [page,personal,meta,ui,start,callback,status,migration,config,cloud]=await Promise.all(paths.map(p=>readFile(new URL("../"+p,import.meta.url),"utf8")));

assert.match(page,/nextway-personal-branding\.js/);
assert.match(page,/nextway-meta-connection\.js/);
assert.match(page,/nextway-instagram-unified-connection\.js/);
const personalScript=page.indexOf('src="/nextway-personal-branding.js"');
const metaScript=page.indexOf('src="/nextway-meta-connection.js"');
const unifiedScript=page.indexOf('src="/nextway-instagram-unified-connection.js"');
assert.ok(personalScript>=0&&metaScript>personalScript&&unifiedScript>metaScript,"Personal Branding must mount before Meta and Unified Login cards");
assert.match(personal,/section\.id='nw-personal-branding'/);
assert.match(meta,/card\.id='nwb-meta-connection'/);
assert.match(ui,/document\.getElementById\('nw-personal-branding'\)/);
assert.match(ui,/nextway-instagram-unified-oauth-start/);
assert.match(ui,/nextway-instagram-unified-oauth-status/);
assert.match(ui,/La configurazione Meta include anche il permesso per i messaggi/);
assert.match(cloud,/window\.NEXTWAY_CLOUD=\{active,/);

assert.match(start,/auth\.getUser\(token\)/);
assert.match(start,/NEXTWAY_INSTAGRAM_UNIFIED_CONFIG_ID/);
assert.match(start,/config_id:\s*configId/);
assert.match(start,/authorization_url/);
assert.doesNotMatch(start,/scope:|instagram_content_publish|instagram_manage_messages|ads_management|ads_read/);

assert.match(callback,/client_business_id/);
assert.match(callback,/NEXTWAY_INSTAGRAM_UNIFIED_REDIRECT_URI/);
assert.match(callback,/redirect_uri:\s*redirectUri,\s*code/);
assert.match(callback,/me\/assigned_instagram_accounts/);
assert.match(callback,/AES-GCM/);
assert.match(callback,/nextway_instagram_unified_connections/);
assert.match(callback,/nextway_instagram_unified_assets/);
assert.match(callback,/Instagram professionale collegato a NEXTWAY/);
assert.doesNotMatch(callback,/console\.log\(.*accessToken|return json\(.*access_token/s);

assert.match(status,/auth\.getUser\(token\)/);
assert.doesNotMatch(status,/access_token_ciphertext|access_token_iv/);

assert.match(migration,/enable row level security/i);
assert.match(migration,/revoke all .* from public, anon, authenticated/i);
assert.match(migration,/grant all .* to service_role/i);
assert.match(config,/\[functions\.nextway-instagram-unified-oauth-start\]\s+verify_jwt = true/);
assert.match(config,/\[functions\.nextway-instagram-unified-oauth-callback\]\s+verify_jwt = false/);
assert.match(config,/\[functions\.nextway-instagram-unified-oauth-status\]\s+verify_jwt = true/);

console.log("NEXTWAY Instagram Unified Login: Personal Branding mount, OAuth configuration, encrypted server-only token storage and account discovery contract verified.");
