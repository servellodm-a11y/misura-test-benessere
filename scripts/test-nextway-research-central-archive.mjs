import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const cloud=fs.readFileSync('nextway-cloud.js','utf8');
const page=fs.readFileSync('nextway-ricerca.html','utf8');

assert.match(cloud,/function addAnalyzedLeadToLocalArchive\(userId,record\)/);
assert.match(cloud,/signal_type:String\(record\?\.signal_type\|\|'Altro segnale documentato'\)/);
assert.match(cloud,/addAnalyzedLeadToLocalArchive,addSearchLeadToLocalArchive/);
assert.match(page,/nextway_list_accessible_workspaces/);
assert.match(page,/api\.addAnalyzedLeadToLocalArchive\(s\.user\.id/);
assert.match(page,/async function archiveVerifiedProspectCentral\(client, workspaceId, x\)/);
assert.match(page,/action:'archive_prospects'/);
assert.match(page,/title:'Dettagli della verifica manuale'/);
assert.match(page,/Current role: '\+String\(x\.profession\|\|''\)/);
assert.match(page,/Current company: '\+String\(x\.company_brand\|\|''\)/);
assert.match(page,/Fonte dichiarata: '\+String\(x\.source\|\|''\)/);
assert.match(page,/Verifica manuale: '\+String\(x\.verified_at\|\|''\)/);
assert.match(page,/registrazione centrale non completata/);
assert.match(page,/Riprova archiviazione centrale/);
assert.match(page,/Identità e fonte registrate nella memoria centrale condivisa del workspace/);
assert.match(page,/Nessun Lead CRM o conversazione Setter è stato creato/);
assert.match(page,/showCrmTransferButton\(msg,status,api,lead\)/);
assert.match(page,/api\.syncLead\(lead\.id\)/);
assert.match(page,/confirm\('Confermi la creazione di un Lead e della relativa conversazione Setter/);
assert.match(page,/centralButton\.addEventListener\('click',archiveCentral\)/);
assert.match(page,/manual_review_confirmed/);
assert.match(page,/eligibility_confirmed:x\.eligibility_confirmed==='on'/);
assert.match(page,/workspaceSelect\.value/);
assert.doesNotMatch(page,/localStorage\.setItem\(['"]nextway_ai_records_v1['"]/);
assert.match(page,/DOMContentLoaded'\s*,\s*loadWorkspaces/);
assert.ok(page.indexOf('/nextway-cloud.js')<page.indexOf('const $=id=>document.getElementById(id)'), 'Cloud runtime must load before research page handlers');

const inline=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.ok(inline.length>=1,'Expected inline search and capture scripts');
inline.forEach((source,index)=>new vm.Script(source,{filename:'nextway-ricerca-inline-'+index+'.js'}));
new vm.Script(cloud,{filename:'nextway-cloud.js'});
console.log('NEXTWAY verified research central archive checks passed.');
