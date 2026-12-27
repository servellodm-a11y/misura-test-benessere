import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const doc = readFileSync('docs/nextway-interaction-opportunity-monitoring.md', 'utf8');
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
assert.match(doc, /migration preparata, non applicata/i, 'The candidate migration state must be explicit');
assert.match(doc, /source_prospect_identity_id.*identità archiviata/i, 'The documentation must map the conceptual source prospect to the actual schema field');
assert.match(doc, /endpoint autenticato e il flusso UI/i, 'Missing API/UI work must remain explicit');
assert.match(doc, /revisione e conferma umana|verifica umana/i, 'Human review must be mandatory');
assert.match(doc, /senza promettere copertura universale/i, 'Platform limitations must remain explicit');
assert.match(doc, /pagine pubbliche Facebook\/LinkedIn, Reddit, forum e piattaforme blog/i, 'Community discovery sources must be explicit');
assert.match(doc, /Non considerare l.appartenenza a un gruppo come prova di interesse commerciale/i, 'Group membership must not be treated as commercial intent');
assert.match(doc, /Non raccogliere diagnosi, patologie, terapie, referti/i, 'Sensitive health information must be excluded');
console.log('NEXTWAY interaction opportunity monitoring scope: all documentation guard assertions passed.');
