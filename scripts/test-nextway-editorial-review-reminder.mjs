import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const migration = await readFile(
  new URL("../supabase/migrations/20261229110000_nextway_editorial_cycle_review_notifications.sql", import.meta.url),
  "utf8"
);

assert.match(migration, /add column if not exists review_notified_at timestamptz/i);
assert.match(migration, /nextway_emit_due_editorial_cycle_review_notifications/);
assert.match(migration, /security invoker/i);
assert.doesNotMatch(migration, /security definer/i);
assert.match(migration, /cycle_scheduled_at <= now\(\) \+ interval '1 hour'/i);
assert.match(migration, /for update of c skip locked/i);
assert.match(migration, /count\(\*\)[\s\S]*?\) = 4/i);
assert.match(migration, /public\.nextway_emit_notification\(/i);
assert.match(migration, /'editorial_cycle_review_due'/);
assert.match(migration, /'\/nextway-ai\.html#nw-editorial-agent'/);
assert.match(migration, /review_notified_at = now\(\)/);
assert.match(migration, /nextway-editorial-cycle-review-notifications/);
assert.match(migration, /publishing_enabled = false/i);
assert.match(migration, /human_approval_required = true/i);
assert.match(migration, /revoke all on function[\s\S]*?from public, anon, authenticated/i);
assert.doesNotMatch(migration, /net\.http_post|functions\/v1|linkedin-publish|meta-publish/i);

console.log("NEXTWAY editorial review reminder migration contract: PASS");
