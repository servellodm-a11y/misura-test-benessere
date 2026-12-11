import assert from 'node:assert/strict';
import fs from 'node:fs';

const ui = fs.readFileSync('nextway-ai.html', 'utf8');
const start = ui.indexOf('const proposalBtn=');
const end = ui.indexOf('bar.append(historyBtn,activityBtn,conversionBtn,proposalBtn)', start);
assert.ok(start >= 0 && end > start, 'commercial proposal panel must be attached to each Lead card');
const block = ui.slice(start, end);
let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };

check(block.includes("proposalBtn.textContent='Proposta commerciale'"), 'Lead card must expose the commercial proposal action');
check(block.includes("proposalAudience.innerHTML") && block.includes('value="customer"') && block.includes('value="wellness_professional"') && block.includes('value="partner"'), 'customer, wellness professional and partner paths must be selectable');
check(block.includes('value="whatsapp"') && block.includes('value="linkedin"') && block.includes('value="email"'), 'WhatsApp, LinkedIn and email channels must be selectable');
check(block.includes("x.identity_check==='confirmed'"), 'drafts must require confirmed identity');
check(block.includes("x.category_manual_confirmed===true"), 'drafts must require manually confirmed category');
check(block.includes('x.verified_at||') && block.includes('^\\d{4}-\\d{2}-\\d{2}$'), 'drafts must require a valid verification date');
check(block.includes("x.category!=='research_result'"), 'unreviewed research results must not receive proposal drafts');
check(block.includes("!x.is_test") && block.includes("!x.archived_at") && block.includes("!['Non interessato','Escluso'].includes(x.status)"), 'test, archived, non-interested and excluded records must be blocked');
check(block.includes("if(audience==='customer')") && block.includes("else if(audience==='wellness_professional')") && block.includes("else if(audience==='partner')"), 'each audience must use an explicit template route');
check(block.includes('Non propongo guadagni garantiti'), 'partner copy must avoid guaranteed-income claims');
check(block.includes('senza sovrappormi alle valutazioni o alle indicazioni sanitarie'), 'wellness professional copy must respect clinical boundaries');
check(block.includes('proposalText.rows=8') && block.includes('proposalText.maxLength=4000'), 'generated draft must remain editable and length-limited');
check(block.includes('navigator.clipboard.writeText(content)'), 'copy action must use the clipboard');
check(block.includes('nessun messaggio è stato inviato'), 'UI must state that no message was sent');
check(!['fetch(', 'XMLHttpRequest', 'sendBeacon', 'addLeadActivity', 'setLeadActivityStatus', 'persist('].some(token => block.includes(token)), 'proposal generation must not call external network, CRM write, activity or persistence functions');
check(block.includes('api.getVerifiedLeadPublicEvidence(x.workspace_id,x.cloud_id)') && [...block.matchAll(/api\\.([A-Za-z_$][\\w$]*)/g)].every(match => match[1] === 'getVerifiedLeadPublicEvidence'), 'proposal generation may read only verified public evidence through the read-only cloud API');

console.log('NEXTWAY commercial proposal drafts: ' + checks + ' safety assertions passed.');
