import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync('nextway-calendar.html','utf8');
const match=html.match(/<script>\s*(\(function\(\)\{[\s\S]*?\}\)\(\);)\s*<\/script>/);
assert.ok(match,'central calendar bootstrap script must exist');
const source=match[1];

assert.match(source,/client\.auth\.getSession\(\)/,'calendar must require an authenticated session');
assert.match(source,/from\('profiles'\)\.select\('active'\)/,'calendar must verify the active profile');
for(const table of ['nextway_lead_activities','nextway_setter_appointments','nextway_setter_followups','nextway_personal_branding_posts','nextway_personal_branding_campaigns']){
 assert.match(source,new RegExp("from\\('"+table+"'\\)\\.select\\("),'calendar must load '+table);
}
assert.match(source,/\.eq\('owner_profile_id',session\.user\.id\)/,'all calendar data must be owner-scoped');
assert.match(source,/\.eq\('next_action_status','open'\)/,'calendar must show only open CRM actions');
assert.match(source,/\.in\('status',\['proposed','confirmed'\]\)/,'calendar must show only proposed or confirmed AI Setter appointments');
assert.match(source,/\.eq\('status','pending'\)/,'calendar must show only pending AI Setter follow-ups');
assert.match(source,/\.eq\('status','scheduled'\)/,'calendar must show only scheduled Personal Branding posts');
assert.match(source,/\.in\('status',\['planned','active'\]\)/,'calendar must show only planned or active campaigns');
assert.match(source,/setterConversationId=/,'AI Setter entries must open their exact conversation');
assert.match(source,/openActivity=/,'CRM entries must open their exact activity');
assert.match(source,/postId=/,'Personal Branding entries must open their exact post');
assert.match(source,/lead\?\.archived_at\|\|lead\?\.is_test/,'calendar must exclude archived and technical-test Lead records');
assert.doesNotMatch(source,/\.insert\(|\.update\(/,'calendar must remain read-only');
new vm.Script(source,{filename:'nextway-calendar-inline.js'});
console.log('NEXTWAY calendar cross-area contract: PASS');
