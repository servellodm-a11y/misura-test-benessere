import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("nextway-dashboard.html", "utf8");
const match = html.match(/<script>\s*(\(function\(\)\{[\s\S]*?\}\)\(\);)\s*<\/script>/);
assert.ok(match, "dashboard cloud bootstrap script must exist");
const source = match[1];
assert.match(source, /NEXTWAY_PUBLIC_CONFIG/, "dashboard must use the shared NEXTWAY runtime configuration");
assert.match(source, /client\.auth\.getSession\(\)/, "dashboard must require the authenticated NEXTWAY session");
assert.match(source, /from\('profiles'\)\.select\('active'\)/, "dashboard must verify the active profile");
assert.match(source, /from\('nextway_leads'\)\.select\(/, "dashboard must read the central cloud Lead archive");
assert.match(source, /eq\('owner_profile_id',session\.user\.id\)/, "dashboard query must be scoped to the authenticated owner");
assert.match(source, /\.range\(offset,offset\+pageSize-1\)/, "dashboard must paginate the cloud archive");
assert.match(source, /isTechnicalTestLead\(x\)/, "technical test records must be excluded");
assert.doesNotMatch(source, /localStorage/, "dashboard must not use a browser-local archive as its source of truth");
assert.match(html, /id="dashboard-refresh"/, "dashboard must expose a manual refresh control");
assert.match(source, /from\('nextway_lead_activities'\)\.select\(/, "dashboard must read CRM follow-up activities");
assert.match(source, /eq\('owner_profile_id',session\.user\.id\).*eq\('next_action_status','open'\)/, "follow-up query must be scoped to the authenticated owner and open actions");
assert.match(source, /not\('next_action_at','is',null\)/, "only scheduled follow-ups must be included");
assert.match(source, /function renderFollowups\(rows\)/, "dashboard must render the follow-up agenda");
assert.match(source, /followup-overdue/, "dashboard must count overdue follow-ups");
assert.match(source, /followup-today/, "dashboard must count follow-ups due today");
assert.match(source, /followup-week/, "dashboard must count follow-ups due within seven days");
assert.doesNotMatch(source, /\.insert\(|\.update\(/, "dashboard agenda must remain read-only");
assert.match(html, /id="followups"/, "dashboard must expose the follow-up list");



assert.match(html, /id="setter-agenda"/, "Dashboard must expose the AI Setter agenda");
assert.match(html, /id="setter-agenda-status"/, "Dashboard must expose AI Setter agenda loading status");
assert.match(source, /from\('nextway_setter_appointments'\)\.select\(/, "Dashboard must load confirmed or proposed AI Setter appointments");
assert.match(source, /from\('nextway_setter_followups'\)\.select\(/, "Dashboard must load pending AI Setter follow-ups");
assert.match(source, /\.eq\('owner_profile_id',session\.user\.id\)/, "AI Setter agenda must be scoped to the authenticated owner");
assert.match(source, /from\('nextway_setter_conversations'\)\.select\(/, "Dashboard must resolve appointment and follow-up conversation context");
assert.match(source, /setterConversationId=/, "AI Setter agenda entries must deep-link to their exact conversation");
assert.match(source, /lead\?\.archived_at\|\|lead\?\.is_test/, "Dashboard must exclude archived and technical-test Lead records from AI Setter agenda");
assert.match(source, /renderSetterAgenda\(setterItems\)/, "Dashboard must render the unified AI Setter agenda");


assert.match(html, /id="branding-agenda"/, "Dashboard must expose the Personal Branding agenda");
assert.match(html, /id="branding-agenda-status"/, "Dashboard must expose Personal Branding agenda loading status");
assert.match(source, /from\('nextway_personal_branding_posts'\)\.select\(/, "Dashboard must load scheduled Personal Branding posts");
assert.match(source, /from\('nextway_personal_branding_campaigns'\)\.select\(/, "Dashboard must load Personal Branding campaign start dates");
assert.match(source, /postId=/, "Scheduled Personal Branding posts must deep-link to the exact post");
assert.match(source, /renderBrandingAgenda\(brandingItems\)/, "Dashboard must render the Personal Branding agenda");


assert.match(source, /from\('nextway_personal_branding_posts'\)\.select\([\s\S]*?\.eq\('owner_profile_id',session\.user\.id\)[\s\S]*?\.eq\('status','scheduled'\)/, "Personal Branding posts must be owner-scoped and scheduled only");
assert.match(source, /from\('nextway_personal_branding_campaigns'\)\.select\([\s\S]*?\.eq\('owner_profile_id',session\.user\.id\)/, "Personal Branding campaigns must be owner-scoped");
assert.match(source, /from\('nextway_setter_appointments'\)\.select\([\s\S]*?\.eq\('owner_profile_id',session\.user\.id\)[\s\S]*?\.in\('status',\['proposed','confirmed'\]\)/, "AI Setter appointments must be owner-scoped and limited to proposed or confirmed");
assert.match(source, /from\('nextway_setter_followups'\)\.select\([\s\S]*?\.eq\('owner_profile_id',session\.user\.id\)[\s\S]*?\.eq\('status','pending'\)/, "AI Setter follow-ups must be owner-scoped and pending only");
assert.doesNotMatch(source, /\.insert\(|\.update\(/, "The unified dashboard must remain read-only across all connected areas");


assert.match(source, /if\(!session\)[\s\S]*?renderSetterAgenda\(\[\]\)[\s\S]*?renderBrandingAgenda\(\[\]\)/, "Dashboard must resolve both cross-area agenda states when the user is not signed in");
assert.match(source, /catch\(error\)[\s\S]*?renderSetterAgenda\(\[\]\)[\s\S]*?renderBrandingAgenda\(\[\]\)/, "Dashboard must resolve both cross-area agenda states after a central loading failure");

console.log("NEXTWAY dashboard central cloud archive contract: PASS");
