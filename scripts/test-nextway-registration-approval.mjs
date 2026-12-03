import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const migration = readFileSync("supabase/migrations/20261203100000_nextway_registration_approval.sql", "utf8");
const cloud = readFileSync("nextway-cloud.js", "utf8");
const setter = readFileSync("supabase/functions/nextway-ai-setter/index.ts", "utf8");
const search = readFileSync("supabase/functions/nextway-search/index.ts", "utf8");
const adminFunction = readFileSync("supabase/functions/nextway-workspace-admin/index.ts", "utf8");
const adminUi = readFileSync("nextway-admin.js", "utf8");
const adminHtml = readFileSync("nextway-admin.html", "utf8");

assert.match(migration, /insert into public\.profiles\s*\(id, email, active\)\s*values\s*\(new\.id, new\.email, false\)/i);
assert.match(migration, /p\.role::text = 'platform_admin'\s+and p\.active is true/i);
assert.match(migration, /public\.nextway_has_workspace_access[\s\S]*?p\.active is true/i);
assert.match(migration, /public\.nextway_list_accessible_workspaces[\s\S]*?p\.active is true/i);
assert.match(migration, /function public\.nextway_is_profile_active\(\)/i);
assert.match(migration, /function public\.nextway_guard_inactive_profile_write\(\)/i);
assert.match(migration, /before insert or update or delete on public\.%I/i);
assert.match(migration, /nextway_leads_insert_owner_or_admin[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_setter_access[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_conversion_insert_owner_or_admin[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_lead_activities_insert_owner_or_admin[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /drop policy if exists nextway_lead_activities_workspace_scope on public\.nextway_lead_activities/i);
assert.match(migration, /drop policy if exists nextway_lead_audit_logs_workspace_scope on public\.nextway_lead_audit_logs/i);
assert.match(migration, /nextway_lead_activities_workspace_select[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_lead_activities_workspace_insert[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_lead_activities_workspace_update[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_lead_activities_workspace_delete[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_lead_audit_logs_workspace_select[\s\S]*?nextway_is_profile_active/i);
assert.doesNotMatch(migration, /create policy nextway_lead_activities_workspace_scope/i);
assert.doesNotMatch(migration, /create policy nextway_lead_audit_logs_workspace_scope/i);
assert.match(migration, /nextway_setter_appointments[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /nextway_workspace_memberships_self_read[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /function public\.nextway_get_staged_setter_output[\s\S]*?nextway_is_profile_active/i);
assert.match(migration, /function public\.nextway_finalize_conversion_activation[\s\S]*?sponsor_id = coalesce\(sponsor_id, r\.sponsor_profile_id\),\s*active = true/i);
assert.match(migration, /insert into public\.profiles \(id, email, full_name, role, sponsor_id, active\)[\s\S]*?r\.sponsor_profile_id, true/i);

assert.match(cloud, /from\(['"]profiles['"]\)\.select\(['"]active['"]\)/);
assert.match(cloud, /Account in attesa di approvazione/i);
assert.match(setter, /from\(["']profiles["']\)\s*\.select\(["']active["']\)/);
assert.match(setter, /Profilo non attivo|Account in attesa di approvazione/i);
assert.match(search, /from\(["']profiles["']\)\s*\.select\(["']active["']\)/);
assert.match(search, /Account in attesa di approvazione/i);

assert.match(adminFunction, /select\("role,active"\)/);
assert.match(adminFunction, /profile\?\.role !== "platform_admin" \|\| profile\?\.active !== true/);
assert.match(adminFunction, /action === "set_profile_active"/);
assert.match(adminFunction, /email_confirmed_at/);
assert.match(adminFunction, /active: body\.active/);
assert.match(adminFunction, /action === "list_pending_accounts"/);
assert.match(adminFunction, /select\("id,role,full_name,active"\)/);
assert.match(adminFunction, /masked_email: maskEmail\(email\)/);
assert.match(adminFunction, /targetProfile\.active !== true/);

assert.match(adminHtml, /id="profile-approval-list"/);
assert.match(adminHtml, /Account in attesa di approvazione/i);
assert.match(adminUi, /function renderProfileApprovals\(\)/);
assert.match(adminUi, /action: "set_profile_active"/);
assert.match(adminUi, /active: true/);

console.log("NEXTWAY registration approval and account activation contract: PASS");
