import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const ui = readFileSync('nextway-ai.html', 'utf8');
const cloud = readFileSync('nextway-cloud.js', 'utf8');

assert.match(cloud, /getOpenLeadActivities/);
assert.match(cloud, /details,next_action_at,next_action_status,lead:nextway_leads\\(display_name\\)/,
  'follow-up retrieval must include the last recorded outcome');
assert.match(ui, /Prepara bozza/);
assert.match(ui, /Copia bozza/);
assert.match(ui, /Bozza locale modificabile: non viene inviata/);
assert.match(ui, /Nessuna risposta/i);
assert.match(ui, /Ha chiesto informazioni/i);
assert.match(ui, /Ha manifestato interesse\\|Interessato/i);
assert.match(ui, /Annulla promemoria/);
assert.match(ui, /const days=\\{no_answer:2,information_requested:1,interested:2,followup_needed:3\\}/);
assert.match(ui, /outcome.value==='not_interested'/);
assert.match(ui, /navigator.clipboard.writeText\\(draftText.value\\)/);
assert.doesNotMatch(ui, /fetch\\(['"]https?:[^'"]*message/i,
  'follow-up drafts must not send messages automatically');

console.log('NEXTWAY follow-up automation: 12 static assertions passed.');
