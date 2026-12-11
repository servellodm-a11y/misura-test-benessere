import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const coreSql = readFileSync(new URL("../supabase/migrations/20261210085117_nextway_messaging_core.sql", import.meta.url), "utf8");

const sql = readFileSync(
  new URL("../supabase/migrations/20261210085740_nextway_messaging_rpcs.sql", import.meta.url),
  "utf8"
);
const leadScopedQueueSql = readFileSync(
  new URL("../supabase/migrations/20261211170000_nextway_messaging_lead_scoped_queue_snapshot.sql", import.meta.url),
  "utf8"
);

const publicRpcs = [
  "nextway_messaging_save_authorization",
  "nextway_messaging_revoke_authorization",
  "nextway_messaging_enqueue_sequence",
  "nextway_messaging_record_inbound_event",
  "nextway_messaging_queue_snapshot"
];

for (const name of publicRpcs) {
  assert.match(sql, new RegExp("CREATE OR REPLACE FUNCTION public\\." + name));
  assert.match(sql, new RegExp("REVOKE ALL ON FUNCTION public\\." + name));
  assert.match(sql, new RegExp("GRANT EXECUTE ON FUNCTION public\\." + name + "[^;]* TO authenticated"));
}

assert.equal((sql.match(/^\s*LANGUAGE sql SECURITY INVOKER/gm) || []).length, 5);
assert.equal((sql.match(/SECURITY DEFINER/g) || []).length, 5);
assert.equal((sql.match(/SET search_path = ''/g) || []).length, 10);
assert.match(sql, /auth\.uid\(\)/);
assert.match(sql, /public\.nextway_has_workspace_access/);
assert.match(sql, /provider_dispatch_disabled/);
assert.match(sql, /provider_dispatch_enabled', false/);
assert.match(sql, /v_provider <> 'manual'/);
assert.match(sql, /revocation_reason = 'Manual opt-out event: '/);
assert.match(sql, /revoked_authorizations/);
assert.match(sql, /v_approval ->> 'approved_by' <> v_actor::text/);
assert.match(sql, /identity_check = 'confirmed'/);
assert.match(sql, /manual_reviewed_at IS NOT NULL/);
assert.match(sql, /ON CONFLICT \(workspace_id, provider, provider_event_key\) DO NOTHING/);
assert.match(coreSql, /UNIQUE \(workspace_id, provider, provider_event_key\)/);
assert.match(sql, /status\x27, \x27duplicate\x27/);
assert.match(sql, /existing\.idempotency_key = requested\.value ->> \x27idempotency_key\x27/);
assert.match(sql, /The Lead row is locked above/);
assert.match(sql, /FOR SHARE/);
assert.match(sql, /Serialize enqueue against consent revocation/);
assert.match(sql, /v_step = ANY\(v_seen_steps\)/);
assert.match(sql, /v_idempotency = ANY\(v_seen_idempotency_keys\)/);
assert.match(sql, /status = 'suppressed'/);
assert.match(sql, /s\.authorization_id = p_authorization_id/);
assert.match(sql, /AND authorization_id = p_authorization_id/);
assert.match(sql, /FOR UPDATE/);
assert.doesNotMatch(sql, /CREATE OR REPLACE FUNCTION public\.nextway_messaging_claim_due_jobs/);
assert.doesNotMatch(sql, /CREATE OR REPLACE FUNCTION public\.nextway_messaging_dispatch/);
assert.match(leadScopedQueueSql, /nextway_messaging_queue_snapshot\([\s\S]*?p_workspace_id uuid, p_lead_id uuid\)/);
assert.match(leadScopedQueueSql, /WHERE workspace_id = p_workspace_id AND lead_id = p_lead_id/);
assert.match(leadScopedQueueSql, /DROP FUNCTION public\.nextway_messaging_queue_snapshot\(uuid\)/);

console.log("NEXTWAY messaging RPC SQL contract: PASS (static safety assertions)");
