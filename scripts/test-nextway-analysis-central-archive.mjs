import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const cloud=fs.readFileSync('nextway-cloud.js','utf8');
const page=fs.readFileSync('nextway-analisi.html','utf8');

assert.match(cloud,/function addAnalyzedLeadToLocalArchive\(userId,record\)/);
assert.match(page,/eligibility_confirmed:checks/);
assert.match(cloud,/workspace_id:workspaceId/);
assert.match(cloud,/category_manual_confirmed:true/);
assert.match(cloud,/identity_check:'confirmed'/);
assert.match(cloud,/manual_review_confirmed:manualReview/);
assert.match(cloud,/canonicalSearchArchiveUrl\(item\.url\)===canonical/);
assert.match(cloud,/addAnalyzedLeadToLocalArchive,addSearchLeadToLocalArchive/);

assert.match(page,/<script src="\/nextway-public-config\.js"><\/script>/);
assert.match(page,/<script src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2"><\/script>/);
assert.match(page,/<script src="\/nextway-cloud\.js"><\/script>/);
assert.match(page,/nextway_list_accessible_workspaces/);
assert.match(page,/api\.addAnalyzedLeadToLocalArchive\(s\.user\.id/);
assert.match(page,/api\.syncLead\(pendingLeadId\)/);
assert.match(page,/confirm\('Confermi la creazione di un Lead e della relativa conversazione Setter/);
assert.match(page,/La scheda viene prima salvata nell’archivio locale condiviso/);
assert.match(page,/Record TEST salvato soltanto nel browser/);
assert.doesNotMatch(page,/localStorage\.setItem\(KEY,JSON\.stringify\(records\)\);document\.getElementById\('result'\)\.textContent='Scheda salvata nell’archivio locale/);

const inline=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]).filter(s=>s.includes('addAnalyzedLeadToLocalArchive'));
assert.equal(inline.length,1,'Expected one analysis page inline script');
new vm.Script(inline[0],{filename:'nextway-analisi-inline.js'});
new vm.Script(cloud,{filename:'nextway-cloud.js'});
console.log('NEXTWAY analysis central archive checks passed.');
