import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const doc = readFileSync('docs/nextway-interaction-opportunity-monitoring.md', 'utf8');
const edge = readFileSync('supabase/functions/nextway-interaction-signals/index.ts', 'utf8');
const ui = readFileSync('nextway-evidenze.html', 'utf8');
const required = [
  'source_prospect_identity_id',
  'source_prospect_url',
  'comment_excerpt',
  'source_post_url',
  'commenter_profile_url',
  'collaboration_interest',
  'customer_information_request',
  'manual_public_review',
  'Nessun nuovo OAuth scope',
  'Nessun invio',
  'acquisizione nel CRM',
  'Facebook',
  'Instagram',
  'LinkedIn',
  'gruppi e community pubbliche',
  'blog e forum pubblici',
  "Non considerare l'appartenenza a un gruppo come prova di interesse commerciale",
  'gruppi chiusi'
];
for (const term of required) assert.ok(doc.includes(term), `Missing monitoring requirement: ${term}`);
assert.match(doc, /prospect\s*→\s*post\s*→\s*commento\s*→\s*scheda provvisoria/i, 'The evidence chain must be explicit');
assert.match(doc, /migration TEST:\*\* applicata/i, 'The TEST migration state must be documented');
assert.match(doc, /Ambiente ufficiale:\*\* nessuna migration/i, 'The official environment must remain untouched');
assert.match(doc, /source_prospect_identity_id.*identità archiviata/i, 'The documentation must map the conceptual source prospect to the actual schema field');
assert.match(doc, /endpoint autenticato e UI manuale/i, 'The authenticated endpoint and manual UI must be documented');
assert.match(doc, /revisione e conferma umana|verifica umana/i, 'Human review must be mandatory');
assert.match(doc, /senza promettere copertura universale/i, 'Platform limitations must remain explicit');
assert.match(doc, /pagine pubbliche Facebook\/LinkedIn, Reddit, forum e piattaforme blog/i, 'Community discovery sources must be explicit');
assert.match(doc, /Non considerare l.appartenenza a un gruppo come prova di interesse commerciale/i, 'Group membership must not be treated as commercial intent');
assert.match(doc, /Non raccogliere diagnosi, patologie, terapie, referti/i, 'Sensitive health information must be excluded');
assert.match(edge, /auth\.getUser\(token\)/, 'The endpoint must validate the caller session');
assert.match(edge, /profiles.*select\("active"\)/s, 'The endpoint must require an active NEXTWAY profile');
assert.match(edge, /nextway_has_workspace_access/, 'The endpoint must check workspace membership');
assert.match(edge, /NEXTWAY_SERVICE_ROLE_KEY.*SUPABASE_SERVICE_ROLE_KEY/s, 'Server-side writes must accept the protected custom or standard Supabase service role secret');
assert.match(edge, /diagnosi\|patologia\|patologie\|terapia\|terapie\|referto\|referti/, 'Health-sensitive excerpts must be rejected server-side');
assert.match(edge, /workspace_id.*source_prospect_identity_id/s, 'Signal creation must retain workspace and source identity');
assert.match(edge, /review_status !== "approved".*identity_verification_status !== "verified".*signal_type/s, 'CRM association must require approval, verified identity, and a relevant signal type');
assert.match(edge, /commentUrl && !commentExternalId/, 'The endpoint must require a stable comment identifier for deduplication');
assert.match(ui, /interactionSignalsPanel/, 'The evidence UI must expose the manual signal capture panel');
assert.match(ui, /loadInteractionSignals/, 'The evidence UI must load the review queue');
assert.match(ui, /saveInteractionSignal/, 'The evidence UI must support manual signal registration');
assert.match(ui, /Collega al CRM/, 'CRM association must be a distinct manual UI action');
assert.match(doc, /\*\*Edge Function TEST:\*\*.*distribuita e attiva \(versione 2\)/i, 'The deployed TEST Edge Function version must be documented');
assert.match(doc, /SUPABASE_SERVICE_ROLE_KEY/i, 'The standard server-side service role secret fallback must be documented');
assert.match(doc, /flusso applicativo completo non è ancora stato collaudato/i, 'End-to-end verification status must be explicit');
assert.match(doc, /NEXTWAY TEST PROSPECT 20261211.*test_only=true/s, 'An existing isolated test prospect must be documented');
assert.match(doc, /NEXTWAY TEST LEAD — PROVA COLLEGAMENTO.*is_test=true/s, 'The isolated TEST CRM lead must be documented');
assert.match(doc, /eed12900-a61f-43c6-b4be-1410d091a976/, 'The exact isolated TEST lead must be documented');
assert.match(doc, /collaudo transazionale in TEST.*collegamento al Lead tecnico/s, "The database CRM gate test must be documented");
console.log('NEXTWAY interaction opportunity monitoring: documentation, endpoint, and UI assertions passed.');
