import assert from "node:assert/strict";
import fs from "node:fs";

const root = "supabase/official-promotion/";
const read = (name) => fs.readFileSync(root + name, "utf8");

const readme = read("README.md");
const preflight = read("00_preflight_read_only.sql");
const schema = read("10_schema_compatibility.sql");
const security = read("20_security_compatibility.sql");
const notifications = read("30_notification_reconciliation.sql");
const scheduler = read("40_scheduler_optional.sql");
const postflight = read("90_postflight_read_only.sql");

for (const name of [
  "00_preflight_read_only.sql",
  "10_schema_compatibility.sql",
  "20_security_compatibility.sql",
  "30_notification_reconciliation.sql",
  "40_scheduler_optional.sql",
  "90_postflight_read_only.sql"
]) assert.ok(fs.existsSync(root + name), `missing promotion file: ${name}`);

assert.ok(readme.includes("applicato in modo incrementale al database ufficiale") && readme.includes("12 registrazioni migration ufficiali dedicate"), "README must document the completed official database promotion");
assert.ok(readme.includes("nextway_gmail_*"), "README must preserve official Gmail-only capabilities");
assert.ok(preflight.includes("pg_cron") && preflight.includes("cron.job"), "preflight must inspect scheduler availability");
assert.ok(preflight.includes("nextway_gmail_send_preflight"), "preflight must inspect official Gmail send functions");
assert.ok(!/\\b(create|alter|drop|grant|revoke|insert|update|delete)\\s+(table|view|policy|trigger|function|extension|index|into)/i.test(preflight), "preflight must remain read-only");

for (const column of [
  "setter_audience", "setter_approach", "setter_channel", "provider",
  "provider_account_id", "provider_conversation_id", "provider_message_id",
  "provider_event_id", "occurred_at", "payload_type", "attachment_metadata",
  "intent_classification", "intent_confidence", "ai_analysis",
  "ai_draft_message", "ai_draft_status", "opt_out_at", "source_inbound_message_id"
]) assert.ok(schema.includes("add column if not exists " + column), `schema must add missing Setter column ${column}`);
assert.ok(schema.includes("nextway_setter_followups") && schema.includes("notified_at"), "schema must add Setter follow-up due marker");
assert.ok(schema.includes("nextway_lead_activities") && schema.includes("next_action_notified_at"), "schema must add CRM due marker");

assert.ok(security.includes("enable row level security"), "Meta assets table must use RLS");
assert.ok(security.includes("security_invoker=true"), "safe Meta view must use invoker security");
assert.ok(security.includes("grant select (owner_profile_id,external_id,name,asset_type)"), "only safe Meta columns may be readable");
assert.ok(!security.includes("access_token_ciphertext") && !security.includes("access_token_iv"), "Meta token fields must not be exposed");

assert.ok(notifications.includes("nextway_notify_incoming_setter_message"), "existing Setter notification handler must be reused");
assert.ok(!notifications.includes("create trigger nextway_setter_inbound_notification"), "no duplicate Setter trigger may be created");
assert.ok(notifications.includes("nextway_emit_due_setter_followup_notifications"), "due Setter notifications must be included");
assert.ok(notifications.includes("nextway_emit_due_lead_activity_notifications"), "due CRM notifications must be included");
assert.ok(notifications.includes("nextway_emit_due_editorial_cycle_review_notifications"), "editorial review notifications must be included");
assert.ok(notifications.includes("review_notified_at"), "editorial review due marker must be included");
assert.ok(notifications.includes("nextway_notify_calendly_inbox_event"), "Calendly inbox notifications must be included");
assert.ok(!notifications.includes("cron.schedule") && !notifications.includes("create extension"), "core notification package must not activate/install a scheduler");

assert.ok(scheduler.includes("pg_cron") && scheduler.includes("cron.job"), "scheduler activation must check prerequisites");
assert.ok(scheduler.includes("raise exception"), "scheduler must stop if prerequisites or duplicate jobs are detected");
assert.ok(!scheduler.includes("create extension"), "scheduler file must not install extensions automatically");
assert.ok(postflight.includes("information_schema") && !/\\b(insert|update|delete|alter|drop|create|grant|revoke)\\s+/i.test(postflight), "postflight must remain read-only");

console.log("NEXTWAY official promotion package contract: OK");
