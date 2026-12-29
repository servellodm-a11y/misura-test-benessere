import assert from "node:assert/strict";
import fs from "node:fs";

const navigation = fs.readFileSync("nextway-navigation.js", "utf8");
const cloud = fs.readFileSync("nextway-cloud.js", "utf8");
const pages = [
  "nextway-ai.html",
  "nextway-motore-ricerca.html",
  "nextway-ricerca.html",
  "nextway-analisi.html",
  "nextway-evidenze.html",
  "nextway-dashboard.html",
  "nextway-admin.html"
];

for (const page of pages) {
  const html = fs.readFileSync(page, "utf8");
  assert.ok(html.includes('/nextway-navigation.js'), page + " must load shared navigation");
}

const links = [...navigation.matchAll(/href="([^"]+)"/g)]
  .map(match => match[1].split("#")[0])
  .filter(path => path.startsWith("/"));
assert.ok(links.length >= 8, "shared navigation must expose the operational sections");
for (const path of links) {
  assert.ok(fs.existsSync("." + path), "navigation target does not exist: " + path);
}

const leadPage = fs.readFileSync("nextway-ai.html", "utf8");
const profile = fs.readFileSync("nextway-profile.js", "utf8");
assert.ok(leadPage.includes('/nextway-profile.js'), "central profile must remain loaded in the Lead workspace");
assert.ok(navigation.includes('Profilo e recapiti'), "navigation must expose the central profile");
assert.ok(navigation.includes('/nextway-ai.html#nextway-personal-profile'), "profile navigation must target the central profile section");
assert.ok(profile.includes("location.hash==='#nextway-personal-profile'"), "central profile must scroll into view when opened from navigation");
assert.ok(navigation.includes('Comunicazioni / AI Setter'), "navigation must expose communications");
assert.ok(navigation.includes("#nw-setter"), "communications link must open the AI Setter section");
const setter = fs.readFileSync("nextway-setter.js", "utf8");
assert.ok(setter.includes("nw-setter"), "AI Setter section anchor must be created by its module");
assert.ok(setter.includes("if (window.location.hash === '#nw-setter')"), "AI Setter must handle navigation after its dynamic section is inserted");
assert.ok(setter.includes("panel.scrollIntoView({ behavior: 'auto', block: 'start' })"), "AI Setter must scroll into view after dynamic insertion");
assert.ok(navigation.includes("Centro notifiche"), "shared navigation must expose the notification center");
assert.ok(navigation.includes("getNotificationApi()"), "notification center must initialize an API on every NEXTWAY area");
assert.ok(navigation.includes("loadDependency('/nextway-public-config.js'"), "areas without the CRM cloud module must load the public environment config");
assert.ok(navigation.includes("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"), "areas without the CRM cloud module must load Supabase client support");
assert.ok(navigation.includes("from('profiles')"), "notification bootstrap must require an active authenticated profile");
assert.ok(navigation.includes("getNotifications(60)"), "notification center must load owner-scoped notifications");
assert.ok(navigation.includes("safeTarget(row.target_url)"), "notification links must be constrained to same-origin paths");
assert.ok(navigation.includes("markNotificationRead(row.id)"), "opening a notification must mark it read");
assert.ok(navigation.includes("markAllNotificationsRead()"), "notification center must support marking all notifications read");
assert.ok(cloud.includes("async function getNotifications(limit=50)"), "cloud API must expose notification reads");
assert.ok(cloud.includes("async function markNotificationRead(notificationId)"), "cloud API must expose single notification read state");
assert.ok(cloud.includes("async function markAllNotificationsRead()"), "cloud API must expose bulk notification read state");
assert.ok(cloud.includes("getNotifications,markNotificationRead,markAllNotificationsRead"), "notification methods must be exported to the shared UI");
const notificationMigration = fs.readFileSync("supabase/migrations/20261229120000_nextway_notification_read_scope_and_crm_activity_due.sql", "utf8");
assert.ok(notificationMigration.includes("grant update (read_at) on public.nextway_notifications to authenticated"), "only notification read state may be updated by authenticated users");
assert.ok(notificationMigration.includes("'editorial'::text") && notificationMigration.includes("'crm'::text"), "notification area constraint must include editorial and CRM reminders");
assert.ok(notificationMigration.includes("nextway_emit_due_lead_activity_notifications"), "due CRM activities must emit internal notifications");
assert.ok(notificationMigration.includes("next_action_notified_at is null"), "due activity notifications must be idempotent");
assert.ok(notificationMigration.includes("nextway_reset_lead_activity_due_notification"), "rescheduling an open activity must reset its reminder");
assert.ok(notificationMigration.includes("'/nextway-ai.html#centralProspectsPanel'"), "CRM activity reminders must deep-link to the Lead activity area");

console.log("NEXTWAY shared navigation: all operational links and central profile entry points verified.");
