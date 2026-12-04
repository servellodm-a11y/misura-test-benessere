import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const ui = readFileSync('nextway-ai.html', 'utf8');
const cloud = readFileSync('nextway-cloud.js', 'utf8');
let checks = 0;
function check(condition, message) { assert.ok(condition, message); checks++; }

check(cloud.includes('getOpenLeadActivities'), 'open follow-up retrieval must exist');
check(cloud.includes("subject,details,occurred_at,next_action_at,next_action_status,lead:nextway_leads(display_name)"), 'follow-up retrieval must include the recorded outcome');
check(ui.includes('Prepara bozza'), 'queue must offer local follow-up drafts');
check(ui.includes('Copia bozza'), 'queue must allow copying a draft');
check(ui.includes('Bozza locale modificabile: non viene inviata'), 'draft must be clearly non-sending');
check(ui.includes('Nessuna risposta'), 'no-answer outcome must have a template');
check(ui.includes('Ha chiesto informazioni'), 'information-request outcome must have a template');
check(ui.includes('Ha manifestato interesse'), 'interested outcome must have a template');
check(ui.includes('Annulla promemoria'), 'queue must allow cancelling reminders');
check(ui.includes('const days={no_answer:2,information_requested:1,interested:2,followup_needed:3}'), 'suggested offsets must be explicit');
check(ui.includes("outcome.value==='not_interested'"), 'non-interest must suppress follow-up scheduling');
check(ui.includes('navigator.clipboard.writeText(draftText.value)'), 'copy must use the local clipboard');
check(ui.includes('Nessun invio o appuntamento automatico'), 'the flow must not book or send automatically');
check(ui.includes("const isNotInterested=outcome.value==='not_interested'"), 'the contact outcome must be captured before the form resets');
check(ui.includes('if(isZoomClosure||isNotInterested)'), 'explicit non-interest must update the Lead status');
check(ui.includes("x.status=isZoomClosure?(outcomeLabel==='Interessato'?'In valutazione':'Non interessato'):'Non interessato';x.local_dirty=true;persist()"), 'non-interest status must be persisted locally for CRM sync');

console.log('NEXTWAY follow-up automation: ' + checks + ' static assertions passed.');
