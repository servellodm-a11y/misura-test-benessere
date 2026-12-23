import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");
const api = await read("supabase/functions/nextway-linkedin-schedule/index.ts");
const worker = await read("supabase/functions/nextway-linkedin-schedule-worker/index.ts");
const schema = await read("supabase/migrations/20261219090000_nextway_linkedin_scheduled_posts.sql");
const dispatch = await read("supabase/migrations/20261219093000_nextway_linkedin_scheduled_dispatch_test.sql");
const hardening = await read("supabase/migrations/20261219094000_nextway_linkedin_scheduler_hmac_and_no_retry.sql");
const claimFix = await read("supabase/migrations/20261219095000_fix_nextway_linkedin_claim_due_ambiguity.sql");
const ui = await read("nextway-messaging-ui.js");

assert.match(api, /defaultSecretKey \|\| Deno\.env\.get\("NEXTWAY_SERVICE_ROLE_KEY"\)/, "LinkedIn scheduler must prefer the injected Supabase secret key");
assert.match(api, /auth\.getUser\(token\)/);
assert.match(api, /profile\?\.active !== true/);
assert.match(api, /owner_profile_id", owner/);
assert.match(api, /confirm_content_approval !== true \|\| payload\.confirm_scheduled_publish !== true/);
assert.match(api, /scheduledAt\.getTime\(\) < Date\.now\(\) \+ 60_000/);
assert.match(api, /"schedule-" \+ await sha256\(owner \+ "\\n" \+ scheduledAt\.toISOString\(\) \+ "\\n" \+ content\)/);
assert.match(api, /\.insert\(row\)/);
assert.doesNotMatch(api, /\.upsert\(row/);
assert.match(api, /error\.code === "23505"/);
assert.match(api, /\.eq\("owner_profile_id", owner\)/);
assert.match(api, /\.in\("status", \["draft", "scheduled", "failed"\]\)/);
assert.match(api, /Access-Control-Allow-Origin/);

assert.match(worker, /X-NEXTWAY-Timestamp/);
assert.match(worker, /X-NEXTWAY-Signature/);
assert.match(worker, /nextway_linkedin_claim_due_posts/);
assert.match(worker, /content_hash_mismatch/);
assert.match(worker, /scopes\.includes\("w_member_social"\)/);
assert.match(worker, /token_expires_at/);
assert.match(worker, /api\.linkedin\.com\/rest\/posts/);
assert.match(worker, /nextway_linkedin_finish_scheduled_post/);
assert.match(worker, /nextway_linkedin_finish_scheduled_post/);
assert.match(hardening, /provider_outcome_unknown_no_retry/);

assert.match(schema, /ENABLE ROW LEVEL SECURITY/);
assert.match(schema, /REVOKE ALL ON TABLE public\.nextway_linkedin_scheduled_posts FROM PUBLIC, anon, authenticated/);
assert.match(schema, /GRANT SELECT ON TABLE public\.nextway_linkedin_scheduled_posts TO authenticated/);
assert.match(schema, /USING \(owner_profile_id = auth\.uid\(\)\)/);
assert.match(schema, /UNIQUE \(owner_profile_id, idempotency_key\)/);
assert.match(schema, /scheduled_publish_authorized_at IS NOT NULL/);

assert.match(dispatch, /create extension if not exists pg_cron/);
assert.match(dispatch, /create extension if not exists pg_net/);
assert.match(dispatch, /vault\.create_secret/);
assert.match(dispatch, /dispatch_enabled boolean not null default false/);
assert.match(dispatch, /for update skip locked/);
assert.match(hardening, /provider_outcome_unknown_no_retry/);
assert.match(claimFix, /attempt_count=0/);
assert.match(claimFix, /for update skip locked/);
assert.match(claimFix, /extensions\.hmac/);
assert.match(claimFix, /cron\.schedule/);

assert.match(ui, /nwm-linkedin-scheduled-at/);
assert.match(ui, /nwm-linkedin-approve-content/);
assert.match(ui, /nwm-linkedin-authorize-schedule/);
assert.match(ui, /confirm_content_approval:true/);
assert.match(ui, /confirm_scheduled_publish:true/);
assert.match(ui, /linkedinScheduleRequest\(\{action:"cancel"/);
assert.match(ui, /loadLinkedInSchedule\(\)/);
assert.match(ui, /Il dispatcher è disattivato/);

console.log("NEXTWAY LinkedIn scheduled publishing contract: PASS (44 assertions)");
