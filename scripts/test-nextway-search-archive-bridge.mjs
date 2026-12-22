import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const cloud=fs.readFileSync('nextway-cloud.js','utf8');
const search=fs.readFileSync('nextway-motore-ricerca.html','utf8');
const archive=fs.readFileSync('nextway-ai.html','utf8');

const captureStart=cloud.indexOf('function addSearchLeadToLocalArchive(userId,record)');
assert.notEqual(captureStart,-1,'Search capture helper must exist');
const captureEnd=cloud.indexOf('\n\n let client=',captureStart);
assert.ok(captureEnd>captureStart,'Search capture helper boundary must exist');
const helper=cloud.slice(captureStart,captureEnd);
assert.match(helper,/category:'research_result'/,'Search results must remain provisional, not become CRM categories automatically');
assert.match(helper,/category_manual_confirmed:false/,'CRM category requires human confirmation');
assert.match(helper,/identity_check:'pending'/,'Identity must remain pending until human verification');
assert.match(helper,/verified_at:''/,'Search capture must not invent a verification date');
assert.match(helper,/local_dirty:true/,'Captured result must remain in the shared account-scoped local archive');
assert.match(helper,/source_title:title/,'Original result title must be retained as provenance');
assert.match(helper,/networker_stage:String\(record\?\.networker_stage/,'Networker stage must be retained');
assert.match(helper,/signal_type:\['Ricerca nuove collaboratrici/,'Only known CRM signal types may be persisted');
assert.match(helper,/suggested_category:/,'Automated category remains a suggestion only');

assert.match(search,/addSearchLeadToLocalArchive\(s\.user\.id/);
assert.match(search,/signal_type:commercialFit\.signal_label/);
assert.match(search,/reviewLead=.+encodeURIComponent\(String\(result\.lead\?\.id/);
assert.match(search,/Apri scheda da verificare nell’Archivio Lead/);
assert.doesNotMatch(search,/syncLead\(/,'Search capture must not create a CRM Lead or sync automatically');

assert.match(archive,/row\.dataset\.localId=String\(x\.id\|\|''\)/);
assert.match(archive,/function focusRequestedLocalLeadReview\(\)/);
assert.match(archive,/const params=new URLSearchParams\(location\.search\);const requestedId=params\.get\('reviewLead'\)/);
assert.match(archive,/focusRequestedLocalLeadReview\(\)/);
assert.match(archive,/const check=row\.querySelector\('input\[type="checkbox"\]'\);if\(check\)check\.checked=true/,'The requested prospect must be preselected in the review queue');
assert.match(archive,/const nameInput=row\.querySelector\('input\[type="text"\]'\);if\(nameInput\)nameInput\.focus/,'The review link must focus the manually verified name field');
assert.match(archive,/riscrivi nome e cognome verificati, conferma identità e categoria/,'Review instructions must preserve human verification');
assert.match(cloud,/if\(!CRM_LEAD_CATEGORIES\.includes\(x\?\.category\)\)return 'category_requires_manual_review'/);
assert.match(cloud,/if\(x\?\.identity_check!=='confirmed'\|\|!hasValidVerificationDate\(x\?\.verified_at\)\)return 'identity_verification_required'/);
assert.match(cloud,/if\(x\?\.category_manual_confirmed!==true\)return 'category_requires_manual_review'/);

new vm.Script(cloud,{filename:'nextway-cloud.js'});
for(const [name,source] of [['search',search],['archive',archive]]){
 const scripts=[...source.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
 assert.ok(scripts.length>0,name+' inline scripts must exist');
 scripts.forEach((script,index)=>new vm.Script(script,{filename:name+'-inline-'+index+'.js'}));
}
console.log('NEXTWAY search-to-archive review bridge checks passed.');
