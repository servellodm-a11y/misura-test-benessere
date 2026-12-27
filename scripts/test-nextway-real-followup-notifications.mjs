import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(
  'supabase/migrations/20261227130000_nextway_real_followup_notifications.sql',
  'utf8'
);

assert.match(migration, /create or replace function public\\.nextway_notify_lead_task\\(\\)/i);
assert.match(migration, /new\\.next_action_at is not null/i);
assert.match(migration, /new\\.next_action_status = 'open'/i);
assert.doesNotMatch(migration, /new\\.activity_type\\s*=\\s*'task'/i,
  'Every activity type with an open next action must be eligible for notification');
for (const type of ['call', 'message', 'email', 'meeting', 'note', 'task']) {
  assert.match(migration, new RegExp(`when '${type}' then`),
    'Notification body must identify the real CRM activity type: ' + type);
}
assert.match(migration, /public\\.nextway_emit_notification\\(/i);
assert.match(migration, /'nextway_lead_activities'/);
assert.match(migration, /new\\.id/);
assert.match(migration, /'lead_task_due'/,
  'Keep the existing event key so existing task notifications are refreshed rather than duplicated');
assert.match(migration, /after insert or update of next_action_at, next_action_status or delete/i,
  'The trigger must also run when a CRM activity is deleted');
assert.match(migration, /if tg_op = 'DELETE' then/i);
assert.match(migration, /owner_profile_id = old\\.owner_profile_id/i);
assert.match(migration, /source_id = old\\.id/i);
assert.match(migration, /return old;/i);
assert.match(migration, /set read_at = coalesce\\(read_at, now\\(\\)\\)/i,
  'Completed, cancelled, or deleted follow-ups must resolve their in-app notification');
assert.match(migration, /owner_profile_id = new\\.owner_profile_id/i);
assert.match(migration, /source_id = new\\.id/i);
assert.match(migration, /revoke all on function public\\.nextway_notify_lead_task\\(\\)\\s+from public, anon, authenticated/i);
assert.match(migration, /does not send external messages/i);
console.log('NEXTWAY real CRM follow-up notification contract: OK');
