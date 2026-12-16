import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const read = (path) => readFileSync(path, "utf8");
const migration = read("supabase/migrations/20261203124359_nextway_test_record_isolation.sql");
const cloud = read("nextway-cloud.js");
const setter = read("nextway-setter.js");
const edge = read("supabase/functions/nextway-ai-setter/index.ts");
const crm = read("nextway-ai.html");
const marker = "Record fittizio creato esclusivamente per verificare il funzionamento tecnico dell'AI Setter. Nessuna persona reale.";

assert.match(migration, /add column if not exists is_test boolean not null default false/i);
assert.match(migration, /display_name = 'NEXTWAY TEST AI SETTER 15112026'/);
assert.match(migration, /source_name = 'TEST TECNICO NEXTWAY'/);
assert.match(migration, /source_url = 'https:\/\/example\.com\/nextway-test'/);
assert.ok(migration.includes(marker.replace(/'/g, "''")), "SQL marker must match the escaped literal fixture evidence");
assert.match(migration, /set is_test = true[\s\S]*?updated_at = now\(\)/);
assert.doesNotMatch(migration, /archived_at\s*=|archive_reason\s*=/i,
  "migration must not bypass the authenticated Lead archive-metadata trigger");
assert.match(migration, /update public\.nextway_setter_conversations[\s\S]*?set status = 'archived'[\s\S]*?l\.is_test is true/);
assert.match(migration, /nextway_guard_lead_test_flag/);
assert.match(migration, /Il flag tecnico del Lead è gestito esclusivamente dal sistema/);
assert.doesNotMatch(migration, /delete\s+from\s+public\.nextway_leads/i);
assert.doesNotMatch(migration, /delete\s+from\s+public\.nextway_setter_workspace_generation_requests/i);

assert.match(cloud, /function isTechnicalTestLead\(record\)/);
assert.match(cloud, /if\(isTechnicalTestLead\(x\)\|\|x\.archived_at\)/);
assert.match(cloud, /!isTechnicalTestLead\(x\)&&!x\.archived_at/);
assert.match(cloud, /is_test:isTechnicalTestLead\(r\)/);
assert.match(cloud, /function isNextwayPreviewHost\(\)/);
assert.match(cloud, /const previewFixture=isNextwayPreviewHost\(\)&&r\.is_test===true&&String\(r\.notes\|\|''\)\.includes\('\[NEXTWAY_MESSAGE_TEST_FIXTURE_V1\]'\)/);\nassert.match(cloud, /if\(isTechnicalTestLead\(r\)&&!previewFixture\)/, "Technical test Leads must remain excluded unless they are explicit preview fixtures");
assert.match(cloud, /test tecnici esclusi/);

assert.match(crm, /function isTechnicalTestLead\(x\)/);
assert.match(crm, /const visible=data\.filter\(x=>!isTechnicalTestLead\(x\)\|\|\(NEXTWAY_PREVIEW_HOST&&x\.is_test===true&&String\(x\.notes\|\|''\)\.includes\('\[NEXTWAY_MESSAGE_TEST_FIXTURE_V1\]'\)\)\)/);
assert.match(crm, /let rows=visible\.filter\(x=>/);
assert.match(setter, /lead:nextway_leads\(source_name,source_url,public_evidence\)/);
assert.ok(setter.includes(marker));
assert.match(setter, /return !technicalTest && !\['closed', 'archived'\]/);

assert.match(edge, /source_name,\s*source_url,\s*is_test,/);
const testGate = edge.indexOf("const technicalTestLead = lead.is_test === true");
const claim = edge.indexOf("nextway_begin_setter_generation");
const budget = edge.indexOf("nextway_reserve_ai_budget");
const provider = edge.indexOf("https://api.openai.com/v1/responses");
assert.ok(testGate >= 0 && testGate < claim && testGate < budget && testGate < provider,
  "technical test records must be blocked before claim, budget reservation, and provider call");
assert.match(edge, /Record tecnico di test: escluso dalla generazione AI/);

console.log("NEXTWAY technical test-record isolation: PASS");
console.log("Legacy technical test Leads remain excluded; only explicit message fixtures are visible and cloud-loaded in preview hosts.");
console.log("All test Leads remain blocked from CRM sync and AI Setter provider generation.");
console.log("The Edge Function blocks test records before claim, budget reservation, and OpenAI.");
console.log("Static only: no production database write, AI request, or record deletion.");
