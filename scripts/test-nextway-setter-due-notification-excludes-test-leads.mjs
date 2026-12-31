import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  'supabase/migrations/20261231130000_nextway_exclude_test_leads_setter_followups.sql',
  'utf8'
);
const promotion = readFileSync(
  'supabase/official-promotion/30_notification_reconciliation.sql',
  'utf8'
);

for (const [label, source] of [['migration', migration], ['official promotion', promotion]]) {
  const start = source.indexOf('create or replace function public.nextway_emit_due_setter_followup_notifications()');
  assert.ok(start >= 0, label + ' must define the Setter due-follow-up worker');
  const end = source.indexOf('$function$;', start);
  assert.ok(end > start, label + ' must contain a complete worker definition');
  const worker = source.slice(start, end);
  assert.match(worker, /join public\.nextway_setter_conversations c/i,
    label + ' must resolve the parent conversation');
  assert.match(worker, /c\.owner_profile_id\s*=\s*f\.owner_profile_id/i,
    label + ' must enforce conversation ownership');
  assert.match(worker, /left join public\.nextway_leads l/i,
    label + ' must resolve the linked CRM Lead');
  assert.match(worker, /c\.lead_id\s+is\s+null\s+or\s+coalesce\(l\.is_test,\s*false\)\s*=\s*false/i,
    label + ' must exclude follow-ups linked to technical/test Leads');
  assert.match(worker, /f\.status\s*=\s*'pending'/i,
    label + ' must notify only pending follow-ups');
  assert.match(worker, /f\.notified_at\s+is\s+null/i,
    label + ' must preserve duplicate protection');
}
console.log('NEXTWAY Setter due notifications exclude technical/test Lead records: PASS');
