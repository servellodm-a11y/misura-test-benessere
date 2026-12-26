import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const doc = readFileSync('docs/nextway-interaction-opportunity-monitoring.md', 'utf8');
const required = [
  'source_prospect_id',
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
  'LinkedIn'
];
for (const term of required) assert.ok(doc.includes(term), `Missing monitoring requirement: ${term}`);
assert.match(doc, /prospect\s*→\s*post\s*→\s*commento\s*→\s*scheda provvisoria/i, 'The evidence chain must be explicit');
assert.match(doc, /revisione e conferma umana|verifica umana/i, 'Human review must be mandatory');
assert.match(doc, /senza promettere copertura universale/i, 'Platform limitations must remain explicit');
console.log('NEXTWAY interaction opportunity monitoring scope: all documentation guard assertions passed.');
