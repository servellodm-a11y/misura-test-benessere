import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const page = readFileSync('nextway-archive-recovery.html', 'utf8');
const crm = readFileSync('nextway-ai.html', 'utf8');

assert.match(crm, /href="\/nextway-archive-recovery\.html"/,
  'the CRM must link to the isolated recovery page');
assert.match(page, /id="status"/,
  'the recovery page must show whether legacy data was found');
assert.match(page, /id="export"/,
  'the user must have an explicit legacy export action');
assert.match(page, /const LEGACY_KEY='nextway_ai_records_v1'/,
  'recovery must target the known unscoped legacy storage key');
assert.match(page, /function readLegacyArchive\(\)[\s\S]*?localStorage\.getItem\(LEGACY_KEY\)[\s\S]*?Array\.isArray\(records\)/,
  'legacy data must be read and validated as an array');
assert.match(page, /exportButton\.disabled=!records\.length/,
  'the export action must remain disabled when no legacy records exist');
assert.match(page, /format:'NEXTWAY_BACKUP_V1',[\s\S]*?records\}/,
  'the legacy export must use the existing additive backup format');

const handlerStart = page.indexOf("exportButton.addEventListener");
const handlerEnd = page.indexOf("\n});\nrefresh();", handlerStart);
assert.ok(handlerStart >= 0 && handlerEnd > handlerStart,
  'the export handler must be present');
const handler = page.slice(handlerStart, handlerEnd);
assert.doesNotMatch(handler, /localStorage\.(?:setItem|removeItem|clear)\(/,
  'export must not mutate or delete the original browser archive');
assert.doesNotMatch(handler, /fetch\(|supabase|syncLocal\(/i,
  'export must not send or synchronize any data');
assert.match(handler, /L’archivio originale è rimasto invariato/,
  'the UI must confirm that export leaves the source unchanged');

console.log('NEXTWAY legacy archive recovery: 10 assertions passed.');
