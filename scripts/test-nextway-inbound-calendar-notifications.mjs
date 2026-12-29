import assert from "node:assert/strict";
import fs from "node:fs";

const migration = fs.readFileSync(
  "supabase/migrations/20261229130000_nextway_inbound_calendar_notifications.sql",
  "utf8"
);
const navigation = fs.readFileSync("nextway-navigation.js", "utf8");

assert.ok(migration.includes("'calendar'::text"), "notification area constraint must allow Calendar");
assert.ok(migration.includes("nextway_notify_setter_inbound_message"), "inbound Setter trigger function must exist");
assert.ok(migration.includes("new.direction = 'incoming'"), "only inbound Setter messages may trigger reply notifications");
assert.ok(migration.includes("'setter_inbound_reply'"), "inbound Setter notifications must have a stable event type");
assert.ok(migration.includes("setterConversationId="), "Setter notifications must deep-link to the correct conversation");
assert.ok(migration.includes("nextway_notify_calendly_inbox_event"), "Calendly trigger function must exist");
assert.ok(migration.includes("new.processing_status <> 'unmatched'"), "only unmatched Calendly events should create notifications");
assert.ok(migration.includes("'calendly_event_unmatched'"), "Calendly notifications must have a stable event type");
assert.ok(migration.includes("'/nextway-ai.html#nw-calendly-inbox'"), "Calendly notifications must deep-link to the inbox");
assert.ok(migration.includes("revoke all on function public.nextway_notify_setter_inbound_message() from public, anon, authenticated"), "Setter trigger function must not be callable by browser roles");
assert.ok(migration.includes("revoke all on function public.nextway_notify_calendly_inbox_event() from public, anon, authenticated"), "Calendly trigger function must not be callable by browser roles");
assert.ok(migration.includes("security definer") && migration.includes("set search_path to 'public', 'pg_temp'"), "trigger functions must use a fixed search path");
assert.ok(navigation.includes("calendar:'Calendario'"), "shared notification center must label Calendar events");
assert.ok(navigation.includes("editorial:'Personal Branding'"), "editorial review reminders must appear under Personal Branding");
const reconciliation = fs.readFileSync(
  "supabase/migrations/20261229140000_nextway_inbound_calendar_notification_reconciliation.sql",
  "utf8"
);
assert.ok(reconciliation.includes("'nextway_calendly_webhook_events'::text"), "Calendly inbox table must be accepted as a notification source");
assert.ok(reconciliation.includes("drop trigger if exists nextway_setter_inbound_notification"), "duplicate Setter notification trigger must be removed");
assert.ok(reconciliation.includes("drop function if exists public.nextway_notify_setter_inbound_message()"), "duplicate Setter notification function must be removed");
assert.ok(reconciliation.includes("create or replace function public.nextway_notify_incoming_setter_message()"), "existing inbound Setter handler must be enhanced in place");
assert.ok(reconciliation.includes("setterConversationId="), "existing Setter notification must deep-link to its conversation");


console.log("NEXTWAY inbound Setter, Calendly, and Personal Branding notification contracts verified.");
