import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("nextway-partner-register.html", "utf8");
const cloud = readFileSync("nextway-cloud.js", "utf8");
const edge = readFileSync("supabase/functions/nextway-partner-registration/index.ts", "utf8");
const config = readFileSync("nextway-public-config.js", "utf8");

for (const required of [
  'id="registration"', 'name="name"', 'name="email"', 'name="phone"',
  'name="partner"', 'submit_registration', 'partner_register',
  'window.NEXTWAY_PUBLIC_CONFIG', 'config.environment!==\'preview\''
]) assert.ok(page.includes(required), `Public Partner page missing: ${required}`);

for (const forbidden of [
  'nextway-cloud.js', 'nextway-ai.html', 'nw-admin', 'nw-leads',
  'Carica richieste Partner', 'Gestione esclusiva Partner', 'CRM'
]) assert.ok(!page.toLowerCase().includes(forbidden.toLowerCase()), `Public Partner page exposes private UI marker: ${forbidden}`);

assert.ok(cloud.includes('nextway-partner-register.html'), "Admin-generated Partner links must target the standalone public page.");
assert.ok(cloud.includes('list_partner_accounts') && cloud.includes('set_partner_access'), "Admin Partner controls must call dedicated server actions.");
assert.ok(cloud.includes("nw-partner-admin-test-create") && cloud.includes("createTestPartner") && cloud.includes("hidden=!previewHost"), "Synthetic Partner creator must be preview-only.");
assert.ok(cloud.includes('Blocca accesso') && cloud.includes('Disattiva account') && cloud.includes('Riattiva'), "Admin UI must expose suspend, deactivate and reactivate actions.");
assert.ok(cloud.includes('isPlatformAdmin()'), "Admin UI must check platform-admin status.");

for (const required of [
  'action === "create_test_partner"', 'action === "list_partner_accounts"', 'action === "set_partner_access"',
  'profile?.role !== "platform_admin"', 'profile.active !== true',
  'target.role !== "partner"', 'updateUserById(partnerId, { ban_duration: "876000h" })',
  'updateUserById(partnerId, { ban_duration: "none" })',
  '["suspend", "deactivate", "reactivate"]',
  'https://kwpnigyjwjmiijaaatzr.supabase.co', 'admin.auth.admin.createUser(', 'email_confirm: true', 'nextway-test-partner-',
  'membership_status: active ? "active" : "suspended"',
  'profileUpdateError'
]) assert.ok(edge.includes(required), `Partner admin Edge Function missing security/control marker: ${required}`);

assert.equal(edge.split('Bearer\\s+').length - 1, 4, "All authenticated actions must parse Bearer tokens consistently.");
assert.ok(!edge.includes('Bearer\\\\s+'), "No action may double-escape the Bearer whitespace matcher.");
assert.ok(config.includes('environment'), "Public runtime configuration must declare its environment.");
console.log("NEXTWAY public Partner registration isolation and admin-only account controls: PASS");
console.log("Static contract only: no user account, Lead, registration request or Partner status was modified.");
