import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const ui = readFileSync('nextway-ai.html', 'utf8');
const cloud = readFileSync('nextway-cloud.js', 'utf8');
const search = readFileSync('nextway-motore-ricerca.html', 'utf8');
let checks = 0;
function check(condition, message) { assert.ok(condition, message); checks++; }

check(ui.includes('Revisione rapida'), 'batch review queue must be visible');
check(ui.includes('Salva revisione selezionati'), 'batch review must save selected records');
check(search.includes('Acquisisci tutti i risultati idonei nell’archivio locale'), 'search results must support batch local capture');
check(search.includes('button.click()'), 'batch capture must reuse the guarded single-record capture action');
check(search.includes('Nessun Lead è stato inviato al CRM'), 'batch capture must not create CRM Leads');
check(ui.includes('reviewRows.slice(0,100)'), 'review queue must be capped at 100 records per page');
check(ui.includes('x.category_manual_confirmed!==true&&(!x.cloud_id||x.local_dirty)'), 'unchanged cloud Leads must not be re-queued unnecessarily');
check(ui.includes("category.value=''"), 'AI-suggested category must not be preselected as human-approved');
check(ui.includes('x.category_manual_confirmed=true'), 'human category confirmation must be persisted');
check(ui.includes('x.category_manual_confirmed=false'), 'unconfirmed category must remain blocked');
check(ui.includes('x.identity_check=identity.value'), 'identity decision must be stored per record');
check(ui.includes("x.verified_at=new Date().toISOString().slice(0,10)"), 'verification date must be recorded');
check(ui.includes('Nessun Lead è stato inviato automaticamente al CRM'), 'batch review must not sync automatically');
check(cloud.includes("x?.category_manual_confirmed!==true"), 'CRM sync must require explicit category confirmation');
check(cloud.includes("x?.identity_check!=='confirmed'"), 'CRM sync must require confirmed identity');
check(cloud.includes('for(const x of selectedRows){try{'), 'CRM sync must checkpoint each previously selected record');
check(cloud.includes('finally{')&&cloud.includes('localStorage.setItem(localArchiveKey(s.user.id),JSON.stringify(rows));'), 'sync progress must persist after each record');
check(cloud.includes("category:'research_result',suggested_category:metadata.suggested_category,category_manual_confirmed:false"), 'AI category must remain a suggestion until manual confirmation');

console.log('NEXTWAY prospect batch workflow: ' + checks + ' static assertions passed.');
