import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const governance = fs.readFileSync("supabase/migrations/20261223165448_nextway_partner_lead_assignment_and_member_permissions.sql", "utf8");
const aiGuard = fs.readFileSync("supabase/migrations/20261223165513_nextway_ai_member_budget_guard.sql", "utf8");
const search = fs.readFileSync("supabase/functions/nextway-search/index.ts", "utf8");

for (const table of [
  "nextway_workspace_member_permissions",
  "nextway_workspace_search_usage_events",
  "nextway_lead_assignments",
]) assert.match(governance, new RegExp("create table if not exists public\\." + table));

assert.match(governance, /can_search_leads boolean not null default false/);
assert.match(governance, /can_use_ai_budget boolean not null default false/);
assert.match(governance, /monthly_search_limit integer not null default 0/);
assert.match(governance, /monthly_ai_budget_usd numeric\(12,2\) not null default 0/);
assert.match(governance, /nextway_leads_assignment_scope[\s\S]*?as restrictive for select to authenticated/i);
assert.match(governance, /assigned_to=auth\.uid\(\)/i);
assert.match(governance, /nextway_assign_lead/);
assert.match(governance, /nextway_revoke_lead_assignment/);
assert.match(governance, /nextway_set_workspace_member_permissions/);
assert.match(governance, /nextway_reserve_workspace_search/);
assert.doesNotMatch(governance, /update\s+public\.nextway_leads/i, "existing Lead records must not be rewritten");

assert.match(aiGuard, /before insert on public\.nextway_ai_usage_events/i);
assert.match(aiGuard, /can_use_ai_budget/);
assert.match(aiGuard, /monthly_ai_budget_usd/);
assert.match(aiGuard, /auth\.uid\(\)<>new\.owner_profile_id/);
assert.match(aiGuard, /pg_advisory_xact_lock[\s\S]*?hashtextextended[\s\S]*?new\.workspace_id::text[\s\S]*?new\.owner_profile_id::text[\s\S]*?select coalesce\(sum/i,
  "AI budget reservations must be serialized per workspace and member before summing usage");

const quotaIndex = search.indexOf('"nextway_reserve_workspace_search"');
const rateIndex = search.indexOf('if (!rateLimit.allowed)');
const providerIndex = search.indexOf('fetch("https://api.tavily.com/search"');
assert.ok(rateIndex >= 0 && quotaIndex > rateIndex && providerIndex > quotaIndex,
  "partner quota must be reserved after provider rate-limit approval and before Tavily fetch");
assert.match(search, /workspace_search_permission_required/);

console.log("NEXTWAY partner governance static contract: PASS");
console.log("Lead assignments are explicit; search and AI permissions default off; per-member monthly limits are enforced before paid operations.");

const assigneeWrite = fs.readFileSync("supabase/migrations/20261223165646_nextway_assignee_lead_write_scope.sql", "utf8");
assert.match(assigneeWrite, /nextway_leads_update_assignee/);
assert.match(assigneeWrite, /nextway_guard_assigned_lead_update/);
assert.match(assigneeWrite, /new\.owner_profile_id is distinct from old\.owner_profile_id/);
assert.match(assigneeWrite, /new\.workspace_id is distinct from old\.workspace_id/);
assert.match(assigneeWrite, /nextway_lead_activities_insert_assignee/);
console.log("Assigned Lead write boundary static contract: PASS");

const workspaceAdmin = fs.readFileSync("supabase/functions/nextway-workspace-admin/index.ts", "utf8");
for (const action of ["set_member_permissions", "list_member_permissions", "assign_lead", "list_lead_assignments", "revoke_lead_assignment", "list_workspace_leads"]) {
  assert.match(workspaceAdmin, new RegExp('action === "' + action + '"'), "missing workspace admin action: " + action);
}
assert.match(workspaceAdmin, /caller\.rpc\("nextway_assign_lead"/);
assert.match(workspaceAdmin, /caller\.rpc\("nextway_set_workspace_member_permissions"/);
console.log("Workspace admin partner-governance API contract: PASS");

const adminHtml = fs.readFileSync("nextway-admin.html", "utf8");
const adminUi = fs.readFileSync("nextway-admin.js", "utf8");
for (const control of ["partner-permission-user", "partner-can-search", "partner-search-limit", "partner-can-ai", "partner-ai-budget", "lead-assignment-lead", "lead-assignment-user", "partner-permissions-save", "lead-assignment-save"]) {
  assert.ok(adminHtml.includes('id="' + control + '"'), "missing admin UI control: " + control);
}
assert.match(adminUi, /loadPartnerGovernance/);
assert.match(adminUi, /set_member_permissions/);
assert.match(adminUi, /assign_lead/);
assert.match(adminUi, /revoke_lead_assignment/);
console.log("NEXTWAY partner governance admin UI contract: PASS");

const draftPersonalization = fs.readFileSync("supabase/migrations/20261223170000_nextway_setter_partner_draft_personalization.sql", "utf8");
for (const token of [
  "alter table public.nextway_setter_messages",
  "add column if not exists original_content",
  "add column if not exists last_edited_by",
  "add column if not exists last_edited_at",
  "create table if not exists public.nextway_setter_message_revisions",
  "create or replace function public.nextway_update_setter_draft",
  "a.assigned_to=auth.uid()",
  "v_message.sent_at is not null",
  "v_message.status in ('closed','archived')",
  "nextway_setter_conversations_assignment_select",
  "nextway_setter_messages_assignment_select",
  "as restrictive for select to authenticated",
  "previous_content,new_content",
  "nextway_can_access_setter_conversation",
  "nextway_setter_conversations_assignment_update",
  "nextway_setter_messages_assignment_update",
  "nextway_setter_conversations_assignment_insert",
  "nextway_setter_messages_assignment_insert"
]) assert.ok(draftPersonalization.includes(token), "missing Setter personalization guard: " + token);
const setterUi = fs.readFileSync("nextway-setter.js", "utf8");
assert.match(setterUi, /id="nwst-save"/);
assert.match(setterUi, /id="nwst-original"/);
assert.match(setterUi, /nextway_update_setter_draft/);
assert.match(setterUi, /Salva versione personalizzata/);
assert.match(setterUi, /Nessun messaggio è stato inviato/);
assert.equal((setterUi.match(/let originalDraft = '';/g) || []).length, 1,
  "original AI draft state must be declared exactly once");
assert.match(setterUi, /last_edited_by,last_edited_at/,
  "saved draft must retrieve editor and timestamp metadata");
assert.match(setterUi, /Autore: ' \+ \(row\.last_edited_by/,
  "saved draft UI must expose the last editor metadata");
assert.match(setterUi, /\$\('nwst-restore'\)\.disabled = !originalDraft/,
  "restore control must be enabled only when the original draft is available");
assert.match(setterUi, /\$\('nwst-save'\)\.disabled = originalDraft === savedDraftContent/,
  "restoring the original must become a saveable revision when content differs");
execFileSync(process.execPath, ["--check", "nextway-setter.js"], { stdio: "pipe" });
console.log("NEXTWAY assigned-partner draft persistence, metadata and editor syntax contract: PASS");
