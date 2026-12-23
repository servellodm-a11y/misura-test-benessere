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
  partnerSql: read("../docs/sql/NEXTWAY-OFFICIAL-SOCIAL-PARTNER-SCHEMA.sql")
};

for (const [name, source] of Object.entries(sources).filter(([name]) => name.endsWith("Start") || name.endsWith("Status"))) {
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

console.log("NEXTWAY official-origin and Partner registration security contracts: OK");
