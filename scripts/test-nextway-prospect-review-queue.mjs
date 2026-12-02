import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const ui = readFileSync('nextway-ai.html', 'utf8');
const cloud = readFileSync('nextway-cloud.js', 'utf8');
const search = readFileSync('nextway-motore-ricerca.html', 'utf8');

assert.match(ui, /Revisione rapida/);
assert.match(ui, /Salva revisione selezionati/);
assert.match(search, /Acquisisci tutti i risultati idonei nell’archivio locale/);
assert.match(search, /button\.click\(\)/);
assert.match(search, /Nessun Lead è stato inviato al CRM/);
assert.match(ui, /reviewRows\.slice\(0,100\)/);
assert.ok(ui.includes("x.category_manual_confirmed!==true&&(!x.cloud_id||x.local_dirty)"),
  'unchanged cloud Leads must not be re-queued solely because the local-only confirmation flag is absent');
assert.match(ui, /category\.value='';/,
  'the batch review must never preselect an AI-suggested category as if it were human-approved');
assert.match(ui, /x\.category_manual_confirmed=true/);
assert.match(ui, /x\.category_manual_confirmed=false/);
assert.match(ui, /x\.identity_check=identity\.value/);
assert.match(ui, /x\.verified_at=new Date\(\)\.toISOString\(\)\.slice\(0,10\)/);
assert.match(ui, /Nessun Lead è stato inviato automaticamente al CRM/);
assert.match(cloud, /x\?\.category_manual_confirmed!==true/);
assert.match(cloud, /x\?\.identity_check!=='confirmed'/);
assert.match(cloud, /category:'research_result',suggested_category:metadata\.suggested_category,category_manual_confirmed:false/,
  'search capture must retain the AI suggestion separately and require human category confirmation');

console.log('NEXTWAY batch prospect review queue: 16 static assertions passed.');
