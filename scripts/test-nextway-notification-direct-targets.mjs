import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const home=fs.readFileSync('nextway-home.js','utf8');
const cloud=fs.readFileSync('nextway-cloud.js','utf8');
const evidence=fs.readFileSync('nextway-evidenze.html','utf8');
const crm=fs.readFileSync('nextway-ai.html','utf8');
const branding=fs.readFileSync('nextway-personal-branding.js','utf8');

assert.match(home,/select\('id,owner_profile_id,area,event_type,title,body,target_url,source_table,source_id,created_at,read_at'\)/,'Notifications must load their exact source references');
assert.match(home,/from\('nextway_lead_activities'\)\.select\('lead_id'\)/,'CRM activity notification must resolve its Lead');
assert.match(home,/params\.set\('openLead',activity\.data\.lead_id\);params\.set\('openActivity',item\.source_id\)/,'CRM activity notification must route to the exact Lead and activity');
assert.match(home,/from\('nextway_lead_public_evidence'\)\.select\('workspace_id'\)/,'Evidence notification must resolve its authorized workspace');
assert.match(home,/params\.set\('evidenceId',item\.source_id\);params\.set\('workspaceId',evidence\.data\.workspace_id\)/,'Evidence notification must route to the exact evidence and workspace');
assert.match(home,/params\.set\('postId',item\.source_id\)/,'Personal Branding notification must route to the exact post');
assert.match(home,/params\.set\('conversionRequestId',item\.source_id\)/,'Conversion notification must route to the exact request');
assert.match(cloud,/get\('conversionRequestId'\)/,'Conversion queue must read the direct notification target');
assert.match(cloud,/String\(req\.id\)===requestedConversionRequest/,'Conversion queue must focus the exact requested record');
assert.match(cloud,/loadLeadConversionQueue\('pending'\)/,'Conversion deep link must load the pending queue automatically');

assert.match(evidence,/get\('workspaceId'\)/,'Evidence page must restore the notification workspace');
assert.match(evidence,/card\.dataset\.evidenceId=String\(item\.id\)/,'Evidence cards must expose the record id');
assert.match(evidence,/get\('evidenceId'\)/,'Evidence page must read the direct target');
assert.match(evidence,/target\.scrollIntoView\(\{behavior:'smooth',block:'center'\}\)/,'Evidence page must focus the selected record');
assert.match(evidence,/from\('nextway_lead_public_evidence'\)\.select\('id,workspace_id,lead_id'\)/,'Evidence notification must also resolve a record already assigned to a Lead');
assert.match(evidence,/\$\('lead'\)\.value=assigned\.data\.lead_id;[\s\S]*?await loadEvidence\(\)/,'Assigned evidence must open under its linked CRM Lead');

assert.match(crm,/item\.dataset\.activityId=String\(ev\.id\)/,'CRM activity rows must expose their id');
assert.match(crm,/get\('openActivity'\)/,'CRM activity view must read the notification target');
assert.match(crm,/Attività selezionata tramite collegamento NEXTWAY/,'CRM activity view must visibly identify the selected activity');
assert.match(crm,/params\.get\('openLead'\)/,'CRM must open the associated Lead before focusing its activity');
assert.match(crm,/const requestedActivity=params\.get\('openActivity'\);if\(requestedActivity\)\{const activityButton=Array\.from\(card\.querySelectorAll\('button'\)\)\.find\(node=>node\.textContent\.trim\(\)==='Attività e follow-up'\);if\(activityButton&&!activityButton\.disabled\)activityButton\.click\(\);\}/,'CRM must open the activity and follow-up panel automatically for a notification deep link');

assert.match(branding,/get\('postId'\)/,'Personal Branding calendar must read the notification target');
assert.match(branding,/select\('scheduled_at'\)\.eq\('id',requestedPost\)\.eq\('owner_profile_id',s\.user\.id\)/,'Personal Branding must resolve the post within the authenticated owner scope');
assert.match(branding,/item\.dataset\.postId=String\(row\.id\)/,'Calendar entries must expose the post id');
assert.match(branding,/Contenuto aperto dalla notifica NEXTWAY/,'Calendar must visibly identify the selected post');

assert.doesNotMatch(home,/\.insert\(/,'Notification navigation must not create records');
assert.doesNotMatch(home,/\.update\(\{[^}]*status/,'Notification navigation must not modify source records');
for(const [name,source] of [['home',home],['branding',branding]]){
 new vm.Script(source,{filename:name+'.js'});
}
for(const [name,source] of [['evidence',evidence],['crm',crm]]){
 const scripts=[...source.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match=>match[1]);
 assert.ok(scripts.length>0,name+' inline script must exist');
 scripts.forEach((script,index)=>new vm.Script(script,{filename:name+'-inline-'+index+'.js'}));
}

const setterNotificationMigration = fs.readFileSync('supabase/migrations/20261228120000_nextway_setter_notification_sources.sql', 'utf8');
assert.match(setterNotificationMigration, /'nextway_setter_appointments'/, 'Notification source allowlist must accept AI Setter appointments');
assert.match(setterNotificationMigration, /'nextway_setter_followups'/, 'Notification source allowlist must accept AI Setter follow-ups');
assert.match(home,/\['nextway_setter_messages','nextway_setter_appointments','nextway_setter_followups'\]/,'All AI Setter notification sources must resolve through one owner-scoped conversation lookup');
assert.match(home,/from\(sourceTable\)\.select\('conversation_id'\)[\s\S]*?\.eq\('owner_profile_id',session\.user\.id\)/,'AI Setter notification targets must be resolved only within the authenticated owner scope');
assert.match(home,/params\.set\('setterConversationId',source\.data\.conversation_id\)/,'AI Setter notifications must open the exact conversation');

console.log('NEXTWAY notification direct-target checks passed.');
