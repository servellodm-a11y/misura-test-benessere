import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  'supabase/migrations/20261231120000_nextway_exclude_test_leads_due_notifications.sql',
  'utf8'
);
const promotion = readFileSync(
  'supabase/official-promotion/30_notification_reconciliation.sql',
  'utf8'
);

for (const [label, source] of [['migration', migration], ['official promotion', promotion]]) {
  const start = source.indexOf('create or replace function public.nextway_emit_due_lead_activity_notifications()');
  assert.ok(start >= 0, label + ' must define the CRM due-notification worker');
  const end = source.indexOf('$function$;', start);
  assert.ok(end > start, label + ' must contain a complete worker definition');
  const worker = source.slice(start, end);
  assert.match(worker, /coalesce\(l\.is_test,\s*false\)\s*=\s*false/i,
    label + ' must exclude technical/test Lead records from due notifications');
  assert.match(worker, /l\.archived_at\s+is\s+null/i,
    label + ' must continue excluding archived Lead records');
  assert.match(worker, /a\.next_action_status\s*=\s*'open'/i,
    label + ' must notify only open CRM actions');
}
console.log('NEXTWAY CRM due notifications exclude technical/test Lead records: PASS');
