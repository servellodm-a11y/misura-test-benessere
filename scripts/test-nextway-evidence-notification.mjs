import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync('supabase/migrations/20261222180000_nextway_evidence_review_notification.sql', 'utf8');
assert.match(migration, /function public\.nextway_notify_pending_evidence\(\)/i);
assert.match(migration, /new\.review_status\s*=\s*'pending'/i);
assert.match(migration, /new\.created_by\s+is\s+not\s+null/i);
assert.match(migration, /'evidence_pending_review'/);
assert.match(migration, /'evidence'/);
assert.match(migration, /'\/nextway-evidenze\.html'/);
assert.match(migration, /'nextway_lead_public_evidence'/);
assert.match(migration, /after insert on public\.nextway_lead_public_evidence/i);
assert.match(migration, /revoke all on function public\.nextway_notify_pending_evidence\(\)\s+from public, anon, authenticated/i);
assert.doesNotMatch(migration, /update public\.nextway_leads|insert into public\.nextway_leads/i);
console.log('NEXTWAY evidence review notification contract: OK');
