import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync('nextway-ai.html', 'utf8');

assert.match(html, /id="legacyArchiveRecovery"/,
  'a visible legacy archive recovery panel must be present');
assert.match(html, /id="legacyArchiveStatus"/,
  'the panel must explain whether a legacy archive was found');
assert.match(html, /id="exportLegacyArchive"/,
  'the user must have an explicit legacy export action');
assert.match(html, /const KEY='nextway_ai_records_v1'/,
  'recovery must target the known unscoped legacy storage key');
assert.match(html, /function readLegacyArchive\(\)\{const raw=localStorage\.getItem\(KEY\);if\(!raw\)return \[\];const records=JSON\.parse\(raw\);if\(!Array\.isArray\(records\)\)/,
  'legacy data must be parsed and validated as an array before export');
assert.match(html, /function refreshLegacyArchiveStatus\(\)[\s\S]*?button\.disabled=!records\.length/,
  'the export action must remain disabled when no legacy records exist');
assert.match(html, /format:'NEXTWAY_BACKUP_V1',[\s\S]*?records\},null,2\)/,
  'the legacy export must use the existing additive backup format');

const exportStart = html.indexOf("el('exportLegacyArchive').addEventListener");
const exportEnd = html.indexOf("el('jsonBackup').addEventListener", exportStart);
assert.ok(exportStart >= 0 && exportEnd > exportStart,
  'the legacy export handler must be present and bounded');
const exportHandler = html.slice(exportStart, exportEnd);
assert.doesNotMatch(exportHandler, /localStorage\.(?:setItem|removeItem|clear)\(/,
  'export must not mutate or delete the original browser archive');
assert.doesNotMatch(exportHandler, /data\s*=|syncLocal\(|from\('nextway_leads'\)/,
  'export must not import or sync records automatically');
assert.match(exportHandler, /L’archivio originale è rimasto invariato/,
  'the UI must confirm that export leaves the source unchanged');

console.log('NEXTWAY legacy archive recovery: 10 assertions passed.');
