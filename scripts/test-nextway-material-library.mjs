import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync('supabase/migrations/20261212120000_nextway_product_material_library.sql', 'utf8');
const ingest = readFileSync('supabase/functions/nextway-knowledge-ingest/index.ts', 'utf8');
const upload = readFileSync('supabase/functions/nextway-knowledge-upload/index.ts', 'utf8');
const adminHtml = readFileSync('nextway-admin.html', 'utf8');
const adminJs = readFileSync('nextway-admin.js', 'utf8');
const workspaceAdmin = readFileSync('supabase/functions/nextway-workspace-admin/index.ts', 'utf8');

for (const field of ['material_kind','product_name','ingredient_name','topic_key','audience_type','market_code','doi','authors','publication_date','evidence_scope','evidence_summary','media_url','duration_seconds','rights_status']) {
  assert.match(migration, new RegExp('add column if not exists ' + field + '\\b'), field + ' metadata column must be migrated');
  assert.ok(ingest.includes(field), field + ' must be validated and persisted by the ingest function');
}
assert.match(migration, /video_approval_rights_check/);
assert.match(migration, /rights_status = 'authorized'/,
  'a video must not be approved until usage rights are confirmed');
assert.match(ingest, /materialKind === "video"/);
assert.match(ingest, /materialKind === "scientific_evidence"/);
assert.match(ingest, /materialKind === "product_sheet" && !productName/);
assert.match(ingest, /!doi && !sourceReference/);
assert.match(ingest, /evidenceScope === "finished_product"/);
assert.match(ingest, /evidenceScope === "ingredient"/);
assert.ok(ingest.includes("https:"),
  'video URLs must use HTTPS');
assert.match(upload, /form\.get\("material_kind"\)/,
  'document uploads must forward the material classification');
assert.match(adminHtml, /id="video-material-form"/,
  'the admin UI must provide a dedicated video-reference form');
assert.match(adminJs, /video-material-form/);
assert.match(adminJs, /approval_status === "pending"/);
assert.match(adminJs, /rights_status !== "authorized"/,
  'the UI must prevent approval of video references with unverified rights');
assert.match(adminJs, /mark_video_rights_authorized/,
  'the admin UI must expose a deliberate rights-verification action');
assert.match(workspaceAdmin, /action === "mark_video_rights_authorized"/,
  'the server must persist explicit video rights verification');
assert.match(workspaceAdmin, /document\.material_kind === "video" && document\.rights_status !== "authorized"/,
  'the server must independently block approval of video references without verified rights');
assert.match(workspaceAdmin, /media_url\s*,\s*duration_seconds\s*,\s*rights_status/,
  'the workspace admin listing must return material metadata');

console.log('NEXTWAY material library contract: metadata, video rights and admin workflows passed.');
