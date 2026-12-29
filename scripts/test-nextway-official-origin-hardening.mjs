import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const sources = {
  metaStart: read("../supabase/functions/nextway-meta-oauth-start/index.ts"),
  metaStatus: read("../supabase/functions/nextway-meta-oauth-status/index.ts"),
  metaCallback: read("../supabase/functions/nextway-meta-oauth-callback/index.ts"),
  instagramStart: read("../supabase/functions/nextway-instagram-unified-oauth-start/index.ts"),
  instagramStatus: read("../supabase/functions/nextway-instagram-unified-oauth-status/index.ts"),
  instagramCallback: read("../supabase/functions/nextway-instagram-unified-oauth-callback/index.ts"),
  partner: read("../supabase/functions/nextway-partner-registration/index.ts"),
  metaContentPreview: read("../supabase/functions/nextway-meta-content-preview/index.ts"),
  knowledgeSourceImport: read("../supabase/functions/nextway-knowledge-source-import/index.ts"),
  gmailSendStart: read("../supabase/functions/nextway-gmail-send-oauth-start/index.ts"),
  gmailSendPreflight: read("../supabase/functions/nextway-gmail-send-preflight/index.ts"),
  partnerSql: read("../docs/sql/NEXTWAY-OFFICIAL-SOCIAL-PARTNER-SCHEMA.sql"),
  baseSql: read("../docs/sql/NEXTWAY-OFFICIAL-SCHEMA-ALIGNMENT.sql"),
  gmailStart: read("../supabase/functions/nextway-gmail-oauth-start/index.ts"),
  gmailRead: read("../supabase/functions/nextway-gmail-read/index.ts"),
  gmailContacts: read("../supabase/functions/nextway-gmail-contacts/index.ts"),
  gmailCallback: read("../supabase/functions/nextway-gmail-oauth-callback/index.ts"),
  linkedinStart: read("../supabase/functions/nextway-linkedin-oauth-start/index.ts"),
  linkedinStatus: read("../supabase/functions/nextway-linkedin-oauth-status/index.ts"),
  linkedinCallback: read("../supabase/functions/nextway-linkedin-oauth-callback/index.ts"),
  linkedinPublish: read("../supabase/functions/nextway-linkedin-publish/index.ts"),
  linkedinSchedule: read("../supabase/functions/nextway-linkedin-schedule/index.ts"),
  aiSetter: read("../supabase/functions/nextway-ai-setter/index.ts"),
  conversionProvisioning: read("../supabase/functions/nextway-conversion-provisioning/index.ts"),
  workspaceAdmin: read("../supabase/functions/nextway-workspace-admin/index.ts"),
  knowledgeIngest: read("../supabase/functions/nextway-knowledge-ingest/index.ts"),
  knowledgeUpload: read("../supabase/functions/nextway-knowledge-upload/index.ts"),
  search: read("../supabase/functions/nextway-search/index.ts")
};

for (const [name, source] of Object.entries(sources).filter(([name]) => ["metaStart", "metaStatus", "instagramStart", "instagramStatus"].includes(name))) {
  assert.match(source, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, name + " must default to fail-closed outside explicit TEST/development mode");
  assert.match(source, /NEXTWAY_CANONICAL_APP_ORIGIN/, name + " must require a canonical official origin");
  assert.match(source, /productionMode[\s\S]*?allowed\.includes\(origin\)/, name + " must use exact origin matching in production");
  assert.match(source, /const (previewOriginAllowed|previewAllowed) = \(origin: string\) => !productionMode/, name + " must restrict preview wildcard matching to non-production");
}

for (const [name, source, param] of [
  ["Meta callback", sources.metaCallback, "meta_oauth"],
  ["Instagram callback", sources.instagramCallback, "instagram_unified"]
]) {
  assert.match(source, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, name + " must default to fail-closed outside explicit TEST/development mode");
  assert.match(source, /NEXTWAY_CANONICAL_APP_ORIGIN/, name + " must pin the return origin");
  assert.match(source, /allowedOrigins\.includes\(\w+\.origin\)/, name + " must check the return origin against the exact allowlist");
  assert.ok(source.includes(param), name + " must preserve the callback result parameter");
}

assert.match(sources.partner, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, "Partner Registration must default to fail-closed outside explicit TEST/development mode");
assert.match(sources.partner, /canonicalOrigin && origin === canonicalOrigin && allowedOrigins\.includes\(origin\)/, "Partner Registration production origin must be exact");
assert.match(sources.partner, /nextway_consume_partner_registration_rate_limit/, "Public Partner registration must consume the rate limit");
assert.match(sources.partner, /p_limit:\s*5/, "Partner registration limit must remain five attempts");
assert.match(sources.partner, /p_window_seconds:\s*900/, "Partner registration window must remain fifteen minutes");
assert.match(sources.partnerSql, /create table if not exists public\.nextway_partner_registration_rate_limits/, "Partner rate-limit table is required");
assert.match(sources.partnerSql, /revoke all on function public\.nextway_consume_partner_registration_rate_limit\(text,integer,integer\) from public,anon,authenticated/, "Rate-limit RPC must not be callable by client roles");
assert.match(sources.partnerSql, /grant execute on function public\.nextway_consume_partner_registration_rate_limit\(text,integer,integer\) to service_role/, "Rate-limit RPC must be service-role only");
assert.match(sources.partnerSql, /window_started_at[\s\S]*?make_interval\(secs => p_window_seconds\)/, "Rate-limit counter must reset atomically after its window");


const corsFunctions = [
  ["Gmail OAuth start", sources.gmailStart],
  ["Gmail read", sources.gmailRead],
  ["Gmail contacts", sources.gmailContacts],
  ["LinkedIn OAuth start", sources.linkedinStart],
  ["LinkedIn OAuth status", sources.linkedinStatus],
  ["LinkedIn publish", sources.linkedinPublish],
  ["LinkedIn schedule", sources.linkedinSchedule]
];
for (const [name, source] of corsFunctions) {
  assert.match(source, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, name + " must default to fail-closed outside explicit TEST/development mode");
  assert.match(source, /NEXTWAY_CANONICAL_APP_ORIGIN/, name + " must require a canonical origin in production");
  assert.match(source, /origin === canonicalOrigin && allowed\.includes\(canonicalOrigin\)/, name + " must require exact canonical origin in production");
  assert.match(source, /productionMode[\s\S]*: \(!origin \|\| allowed\.includes\(origin\) \|\| previewOriginAllowed\(origin\)\)/, name + " must permit preview origins only in explicit non-production mode");
  assert.match(source, /if \(!originAllowed\(origin\)\)/, name + " must reject origins outside the environment policy");
  assert.doesNotMatch(source, /const productionOrigin = "https:\/\/misura-test-benessere\.netlify\.app"/, name + " must not use a hardcoded production-origin fallback");
}

const additionalCorsFunctions = [
  ["AI Setter", sources.aiSetter],
  ["Conversion Provisioning", sources.conversionProvisioning],
  ["Workspace Admin", sources.workspaceAdmin],
  ["Knowledge Ingest", sources.knowledgeIngest],
  ["Knowledge Upload", sources.knowledgeUpload],
  ["Public Search", sources.search]
];
for (const [name, source] of additionalCorsFunctions) {
  if (name === "AI Setter") {
    assert.match(source, /const canonicalOrigin = "https:\/\/misura-test-benessere\.pages\.dev"/, "AI Setter must pin the canonical official origin");
    assert.match(source, /return origin === canonicalOrigin/, "AI Setter must allow only the canonical official origin");
    assert.doesNotMatch(source, /NEXTWAY_CANONICAL_APP_ORIGIN|previewOriginAllowed|localhost|configuredOrigins|NEXTWAY_ALLOWED_ORIGINS/,
      "AI Setter must not accept environment-configured, local or preview origins");
  } else if (name === "Workspace Admin") {
    assert.ok(source.includes('const canonicalOrigin = "https://misura-test-benessere.pages.dev"'), "Workspace Admin must pin the canonical official origin");
    assert.ok(source.includes("return !origin || origin === canonicalOrigin"), "Workspace Admin must allow only the canonical official origin");
    assert.doesNotMatch(source, /NEXTWAY_CANONICAL_APP_ORIGIN|NEXTWAY_ALLOWED_ORIGINS|NEXTWAY_ENVIRONMENT|localhost|previewOriginAllowed/,
      "Workspace Admin must not accept environment-configured, local or preview origins");
    assert.ok(source.includes("if (!isAllowedOrigin(origin))"), "Workspace Admin must reject origins outside the canonical policy");
  } else {
    assert.match(source, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, name + " must default to fail-closed outside explicit TEST/development mode");
    assert.match(source, /NEXTWAY_CANONICAL_APP_ORIGIN/, name + " must require a canonical official origin");
    assert.match(source, /origin === canonicalOrigin && allowedOrigins\\.includes\\(canonicalOrigin\\)/, name + " must require exact canonical origin in production");
    assert.match(source, /previewOriginAllowed = \\(origin: string\\) => !productionMode/, name + " must allow Pages preview only in explicit non-production mode");
    assert.match(source, /if \\(!isAllowedOrigin\\(origin\\)\\)/, name + " must reject origins outside the environment policy");
    assert.doesNotMatch(source, new RegExp("https://[a-z0-9-]+\\\\.misura-test-benessere\\\\.pages\\\\.dev\\\"", "i"), name + " must not hardcode a Pages preview hostname");
    assert.match(source, /!productionMode \\? \\["http:\\/\\/localhost:8000"\\] : \\[\\]/, name + " may allow localhost only outside production mode");
  }
}


const remainingCorsFunctions = [
  ["Meta content preview", sources.metaContentPreview],
  ["Official Knowledge source import", sources.knowledgeSourceImport],
  ["Gmail Send OAuth start (kept disabled)", sources.gmailSendStart],
  ["Gmail Send preflight (no dispatch)", sources.gmailSendPreflight]
];
for (const [name, source] of remainingCorsFunctions) {
  assert.match(source, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, name + " must default to fail-closed outside explicit TEST/development mode");
  assert.match(source, /NEXTWAY_CANONICAL_APP_ORIGIN/, name + " must require a canonical official origin");
  assert.match(source, /origin === canonicalOrigin && allowedOrigins\.includes\(canonicalOrigin\)/, name + " must require exact canonical origin in production");
  assert.match(source, /previewOriginAllowed = \(origin: string\) => !productionMode/, name + " must allow preview only in explicit non-production mode");
  assert.match(source, /if \(!originAllowed\(origin\)\)/, name + " must reject origins outside the environment policy");
  assert.doesNotMatch(source, /https:\/\/misura-test-benessere\.netlify\.app["]/, name + " must not use a hardcoded origin fallback");
}
assert.match(sources.gmailSendStart, /dispatch_enabled: false/, "Gmail Send OAuth must remain explicitly non-dispatching");
assert.match(sources.gmailSendPreflight, /Intentionally no Gmail API call/, "Gmail Send preflight must remain a non-sending check");

assert.match(sources.gmailCallback, /NEXTWAY_GMAIL_RETURN_URL/, "Gmail callback must use a configurable return URL");
assert.match(sources.gmailCallback, /url\.origin === canonicalOrigin && allowedOrigins\.includes\(canonicalOrigin\)/, "Gmail callback must pin the return URL to the exact official origin");
assert.match(sources.gmailCallback, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, "Gmail callback must default to fail-closed");
assert.doesNotMatch(sources.gmailCallback, /deploy-preview-161--misura-test-benessere\.netlify\.app/, "Gmail callback must not contain a preview redirect");
assert.match(sources.linkedinCallback, /url\.origin === canonicalOrigin && allowedOrigins\.includes\(canonicalOrigin\)/, "LinkedIn callback must pin the return URL to the exact official origin");
assert.match(sources.linkedinCallback, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, "LinkedIn callback must default to fail-closed");
assert.match(sources.linkedinCallback, /previewOriginAllowed\(url\.origin\)/, "LinkedIn preview return URLs must be limited to explicit non-production mode");


assert.match(sources.gmailContacts, /NEXTWAY_GMAIL_CONTACTS_WORKSPACE_ID/, "Gmail Contacts must require an environment-specific workspace id");
assert.doesNotMatch(sources.gmailContacts, /d110b4c4-8bb9-4283-8539-3167b60ac925/, "Gmail Contacts must not hardcode the TEST workspace id");
assert.match(sources.gmailContacts, /testMode \? leadsQuery\.eq\("is_test", true\) : leadsQuery\.or\("is_test\.is\.null,is_test\.eq\.false"\)/, "Gmail Contacts must isolate TEST and official Lead records");
assert.ok(sources.partnerSql.includes("token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$')"), "Partner rate-limit table hash check must be a complete 64-char SHA-256 regex");
assert.ok(sources.partnerSql.includes("if p_token_hash !~ '^[a-f0-9]{64}$' or p_limit"), "Partner rate-limit RPC hash check must be syntactically complete");
assert.equal((sources.partnerSql.match(/create table if not exists/gi) || []).length, 7, "Partner/Instagram schema package must contain exactly seven tables");
assert.equal((sources.partnerSql.match(/^commit;$/gm) || []).length, 1, "Partner/Instagram schema package must contain one transaction commit");
assert.equal((sources.partnerSql.match(/^begin;$/gm) || []).length, 1, "Partner/Instagram schema package must contain one transaction begin");

assert.equal((sources.baseSql.match(/create table if not exists/gi) || []).length, 4, "Base official schema package must contain exactly four tables");
assert.equal((sources.baseSql.match(/^begin;$/gm) || []).length, 1, "Base official schema package must contain one transaction begin");
assert.equal((sources.baseSql.match(/^commit;$/gm) || []).length, 1, "Base official schema package must contain one transaction commit");
assert.match(sources.baseSql, /alter column lead_id drop not null/i, "Base package must allow unassigned public evidence pending review");
assert.match(sources.baseSql, /grant update \(read_at\) on public\.nextway_notifications to authenticated/i, "Notifications must allow the owner to update only read_at");
assert.match(sources.baseSql, /revoke all on public\.nextway_meta_oauth_states from public, anon, authenticated/i, "Meta OAuth state must remain server-only");


console.log("NEXTWAY official-origin, Gmail/LinkedIn, Gmail Contacts, and Partner schema security contracts: OK");
