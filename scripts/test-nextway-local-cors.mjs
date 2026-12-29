import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const files = [
  "../supabase/functions/nextway-workspace-admin/index.ts",
  "../supabase/functions/nextway-ai-setter/index.ts",
  "../supabase/functions/nextway-search/index.ts",
  "../supabase/functions/nextway-knowledge-ingest/index.ts",
  "../supabase/functions/nextway-knowledge-upload/index.ts",
  "../supabase/functions/nextway-conversion-provisioning/index.ts",
  "../supabase/functions/nextway-conversion-review-admin/index.ts",
];

for (const relativePath of files) {
  const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
  if (relativePath === "../supabase/functions/nextway-ai-setter/index.ts") {
    assert.match(source, /const canonicalOrigin = "https:\/\/misura-test-benessere\.pages\.dev"/, relativePath + ": canonical production origin must be explicit");
    assert.match(source, /return origin === canonicalOrigin/, relativePath + ": only the canonical production origin may pass");
    assert.doesNotMatch(source, /localhost|previewOriginAllowed|configuredOrigins|NEXTWAY_ALLOWED_ORIGINS/, relativePath + ": local, preview and configurable origins are forbidden for production AI Setter");
  } else if (relativePath === "../supabase/functions/nextway-workspace-admin/index.ts") {
    assert.match(source, /const canonicalOrigin = "https:\/\/misura-test-benessere\.pages\.dev"/, relativePath + ": canonical production origin must be explicit");
    assert.match(source, /const allowedOrigins = \[canonicalOrigin\]/, relativePath + ": allow-list must contain only the canonical origin");
    assert.match(source, /return !origin \|\| origin === canonicalOrigin/, relativePath + ": only the canonical browser origin may pass");
    assert.doesNotMatch(source, /localhost|previewOriginAllowed|configuredOrigins|NEXTWAY_ALLOWED_ORIGINS|NEXTWAY_CANONICAL_APP_ORIGIN/, relativePath + ": local, preview and configurable origins are forbidden");
  } else {
    assert.match(source, /!productionMode \? \["http:\/\/localhost:8000"\] : \[\]/, relativePath + ": localhost must be allowed only outside production");
    assert.match(source, /\.\.\.configuredOrigins/, relativePath + ": configured origins must be preserved");
    assert.match(source, /allowedOrigins\.includes\(origin\)/, relativePath + ": explicit origin allow-list check missing");
    assert.match(source, /previewOriginAllowed[\s\S]*?\.pages\\?\.dev/, relativePath + ": Pages preview must be matched dynamically only outside production");
    assert.match(source, /deploymentEnvironment !== "test" && deploymentEnvironment !== "development"/, relativePath + ": production mode must fail closed by default");
  }
  assert.match(source, /Access-Control-Allow-Origin/, relativePath + ": CORS allow-origin response missing");
  assert.match(source, /req\.method === "OPTIONS"/, relativePath + ": OPTIONS preflight handling missing");
  assert.doesNotMatch(source, /Access-Control-Allow-Origin["']?\s*:\s*["']\*["']/i, relativePath + ": wildcard CORS is forbidden");
}

console.log("NEXTWAY CORS: all seven functions restrict localhost and Pages previews to explicit non-production mode; production origin is fail-closed without wildcard CORS: PASS");
