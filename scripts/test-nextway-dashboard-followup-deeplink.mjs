import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const dashboard=fs.readFileSync('nextway-dashboard.html','utf8');
const archive=fs.readFileSync('nextway-ai.html','utf8');

assert.match(dashboard,/select\('id,lead_id,owner_profile_id,activity_type,subject,next_action_at,next_action_status,lead:nextway_leads\(display_name,archived_at\)'\)/,'Agenda must retrieve CRM activity and its Lead');
assert.match(dashboard,/openLead\.href='\/nextway-ai\.html\?openLead='\+encodeURIComponent\(String\(item\.lead_id\)\)\+'&openActivity='\+encodeURIComponent\(String\(item\.id\)\)/,'Each CRM follow-up must link to its exact Lead and activity');
assert.match(dashboard,/openLead\.textContent='Apri attività'/,'The agenda link must be visible and explicitly open the activity');
assert.match(dashboard,/openLead\.setAttribute\('aria-label','Apri le attività CRM di '/,'The agenda link must have an accessible label describing the activity destination');
assert.match(archive,/params\.get\('openActivity'\)/,'CRM archive must read the exact activity deep-link parameter');
assert.match(archive,/String\(ev\.id\)===requestedActivity/,'CRM activity list must select only the requested activity');
assert.match(archive,/Attività selezionata tramite collegamento NEXTWAY/,'Selected activity must be visibly identified for the user');

assert.match(archive,/a\.dataset\.cloudId=x\.cloud_id\|\|''/,'Lead cards must expose the central CRM id for navigation');
assert.match(archive,/edit\.dataset\.localLeadEdit='true'/,'Lead edit action must be addressable by the deep link');
assert.match(archive,/params\.get\('openLead'\)/,'CRM archive must read the dashboard deep-link parameter');
assert.match(archive,/querySelectorAll\('#records \[data-cloud-id\]'\)/,'Deep link must locate the card by central CRM id');
assert.match(archive,/card\.querySelector\('\[data-local-lead-edit="true"\]'\)/,'Deep link must open the selected Lead editor');
assert.match(archive,/if\(edit&&!edit\.disabled\)edit\.click\(\)/,'Deep link must use the existing safe edit action');
assert.doesNotMatch(dashboard,/syncLead\(/,'Dashboard navigation must not synchronize or modify CRM data');

for(const [name,source] of [['dashboard',dashboard],['archive',archive]]){
 const scripts=[...source.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
 assert.ok(scripts.length>0,name+' inline scripts must exist');
 scripts.forEach((script,index)=>new vm.Script(script,{filename:name+'-inline-'+index+'.js'}));
}
console.log('NEXTWAY dashboard-to-CRM follow-up deep-link checks passed.');
