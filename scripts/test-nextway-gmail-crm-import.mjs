import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const ui = await read("../nextway-messaging-ui.js");
const cloud = await read("../nextway-cloud.js");
const crm = await read("../nextway-messaging-crm.js");
const html = await read("../nextway-ai.html");
const migration = await read("../supabase/migrations/20261217100000_nextway_gmail_crm_activity_import.sql");

assert.match(ui, /let gmailLeadOptions=\[\]/);
assert.match(ui, /Registra nello storico del Lead/);
assert.match(ui, /Seleziona il Lead corretto/);
assert.match(ui, /cloud\.addLeadActivity\(leadId/);
assert.match(ui, /source_system:"gmail"/);
assert.match(ui, /source_external_id:String\(thread\.thread_id\)/);
assert.match(ui, /Già registrata/);
assert.match(ui, /Gmail resta in sola lettura/);
assert.match(ui, /mai il contenuto integrale/);
assert.match(cloud, /source_system,source_external_id/);
assert.match(cloud, /onConflict:'owner_profile_id,source_system,source_external_id',ignoreDuplicates:true/);
assert.match(cloud, /already_exists:true/);
assert.match(migration, /nextway_lead_activities_source_pair_check/);
assert.match(migration, /CREATE UNIQUE INDEX nextway_lead_activities_external_source_unique/);
assert.match(migration, /owner_profile_id, source_system, source_external_id/);
assert.doesNotMatch(migration, /WHERE source_system IS NOT NULL/);
assert.match(crm, /Email importata manualmente da Gmail/);
assert.match(crm, /Gmail · importazione manuale · sola lettura/);
assert.match(crm, /source_system,source_external_id/);
assert.match(html, /ev\.source_system==='gmail'/);
assert.match(ui, /Gmail · autorizzazione separata per invio approvato/);
assert.match(ui, /nextway-gmail-send-oauth-start/);
assert.match(ui, /L'invio NEXTWAY resta disabilitato/);
assert.doesNotMatch(ui, /gmail\.modify|users\/me\/messages\/send/);

console.log("NEXTWAY Gmail manual CRM import: PASS (20 assertions)");
