import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const migration = readFileSync(
  "supabase/migrations/20261224120000_nextway_setter_calendar_notifications.sql",
  "utf8"
);
const calendar = readFileSync("nextway-calendar.html", "utf8");

const has = (source, fragment, message) =>
  assert.ok(source.includes(fragment), message || "Missing expected source fragment: " + fragment);

// Appointment notifications are generated only by real row inserts or relevant updates.
has(migration, "create or replace function public.nextway_notify_setter_appointment()");
has(migration, "after insert or update of scheduled_at, status");
has(migration, "new.status in ('proposed', 'confirmed')");
has(migration, "old.scheduled_at is distinct from new.scheduled_at");
has(migration, "old.status is distinct from new.status");
has(migration, "'nextway_setter_appointments'");
has(migration, "'setter_appointment_updated'");

// Follow-up notifications track due date, status and instruction changes.
has(migration, "create or replace function public.nextway_notify_setter_followup()");
has(migration, "after insert or update of due_at, status, instructions");
has(migration, "new.status = 'pending'");
has(migration, "old.due_at is distinct from new.due_at");
has(migration, "old.instructions is distinct from new.instructions");
has(migration, "'nextway_setter_followups'");
has(migration, "'setter_followup_updated'");

// Both notifications open the exact conversation and use the existing idempotent notification emitter.
has(migration, "public.nextway_emit_notification(");
has(migration, "'/nextway-ai.html?setterConversationId=' || new.conversation_id::text || '#nw-setter'");
has(migration, "drop trigger if exists nextway_setter_appointment_notification");
has(migration, "drop trigger if exists nextway_setter_followup_notification");
has(migration, "security definer");
has(migration, "set search_path = public, pg_temp");

// Calendar query must use statuses allowed by the official table constraints.
has(calendar, ".in('status',['proposed','confirmed'])");
assert.ok(!calendar.includes("(\"cancelled\",\"completed\",\"declined\")"),
  "Calendar must not query the unsupported declined appointment status");
has(calendar, "setterConversationId");
has(calendar, "nextway_setter_appointments");
has(calendar, "nextway_setter_followups");
assert.ok(!/\.insert\s*\(/i.test(calendar), "Calendar read path must not create operational records");
assert.ok(!/\.update\s*\(/i.test(calendar), "Calendar read path must not modify operational records");

console.log("NEXTWAY AI Setter appointment/follow-up notifications and calendar status filters: PASS");
