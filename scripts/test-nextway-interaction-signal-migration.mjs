import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sql = readFileSync('supabase/migrations/20261226130000_nextway_interaction_opportunity_signals.sql', 'utf8');
const required = [
  'nextway_interaction_opportunity_signals',
  'source_prospect_identity_id',
  'source_post_url',
  'comment_excerpt',
  'commenter_profile_url',
  'collaboration_interest',
  'customer_information_request',
  'manual_public_review',
  'official_api',
  'review_status',
  'crm_lead_id',
  'enable row level security',
  'revoke insert, update, delete on public.nextway_interaction_opportunity_signals from authenticated',
  'grant all on public.nextway_interaction_opportunity_signals to service_role',
  'nextway_guard_interaction_signal_scope',
  'v_identity_workspace is distinct from new.workspace_id',
  'v_identity_status not in (\'reviewed\',\'acquired\')',
  'La provenienza e il contenuto della segnalazione sono immutabili.'
];
for (const term of required) assert.ok(sql.toLowerCase().includes(term.toLowerCase()), `Missing SQL safeguard: ${term}`);
assert.match(sql, /crm_lead_id is null or \(review_status = 'approved' and identity_verification_status = 'verified'\)/i, 'A CRM link must require an approved signal and verified identity');
assert.match(sql, /unique index if not exists nextway_interaction_comment_url_uidx/i, 'Comment URLs must be deduplicated within the workspace');
assert.match(sql, /comment_excerpt text not null check \(length\(btrim\(comment_excerpt\)\) between 1 and 1200\)/i, 'Comment excerpts must be bounded');
assert.match(sql, /commenter_profile_url text check[\s\S]*?\^https\?:\/\//i, 'Profile URL must be HTTP(S) only');
assert.match(sql, /create or replace function public\.nextway_guard_interaction_signal_scope\([\s\S]*?\)\s*returns trigger[\s\S]*?as \$\$[\s\S]*?end;\s*\$\$;/i, 'Trigger function must use a valid PostgreSQL dollar-quoted body');
console.log('NEXTWAY interaction signal migration guard: all static assertions passed.');
