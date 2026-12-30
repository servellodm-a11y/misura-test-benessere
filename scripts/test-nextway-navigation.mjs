import assert from "node:assert/strict";
import fs from "node:fs";

const navigation = fs.readFileSync("nextway-navigation.js", "utf8");
const pages = [
  "nextway-ai.html",
  "area-personal-branding/index.html",
  "area-profilo/index.html",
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
assert.ok(navigation.includes('data-notification-area="lead"'), "Lead links must expose their notification area");
assert.ok(navigation.includes('data-notification-area="evidence"'), "Evidence link must expose its notification area");
assert.ok(navigation.includes('data-notification-area="setter"'), "AI Setter link must expose its notification area");
assert.ok(navigation.includes('data-notification-area="personal_branding"'), "Personal Branding link must expose its notification area");
assert.ok(navigation.includes('data-notification-area="admin"'), "Administration link must expose its notification area");
assert.ok(navigation.includes('data-notification-area="calendar"'), "Calendar link must expose its notification area");
assert.ok(navigation.includes("nextway-area-notifications"), "operational pages must expose their area notification bell");
assert.ok(navigation.includes("personal_branding:'Personal Branding',calendar:'Calendario'"), "calendar notification bell must have an accessible area label");
assert.ok(navigation.includes("/nextway-home.html?area="), "area bell must open the notification center filtered to its area");
assert.ok(navigation.includes(".from('nextway_notifications').select('area')"), "shared navigation must load unread notification counts by area");
assert.ok(navigation.includes("crm:'Gestione Lead'"), "legacy CRM notifications must be grouped under Lead");
assert.ok(navigation.includes("(totals.crm||0)"), "Lead navigation badge must aggregate legacy CRM notification counts");
for (const path of links) {
  assert.ok(fs.existsSync("." + path), "navigation target does not exist: " + path);
}

const adminPage = fs.readFileSync("nextway-admin.html", "utf8");
const adminScript = fs.readFileSync("nextway-admin.js", "utf8");
const conversionAdmin = fs.readFileSync("supabase/functions/nextway-conversion-review-admin/index.ts", "utf8");
const supabaseConfig = fs.readFileSync("supabase/config.toml", "utf8");
const conversionMigration = fs.readFileSync("supabase/migrations/20261229150000_nextway_admin_conversion_request_review.sql", "utf8");
const notificationScheduler = fs.readFileSync("supabase/operations/nextway-notification-scheduler.sql", "utf8");
assert.ok(adminPage.includes('id="conversion-review-panel"'), "administration must expose the conversion review panel");
assert.ok(adminScript.includes('action: "list_conversion_requests"'), "administration must load conversion requests through the protected review endpoint");
assert.ok(adminScript.includes('action: "review_conversion_request"'), "administration must submit manual decisions through the protected review endpoint");
assert.ok(adminScript.includes("loadAiBudget()") && adminScript.includes("loadConversionRequests()"), "administration must load the AI budget automatically after platform-admin authentication");
assert.ok(adminScript.includes("Budget AI non configurato") && adminScript.includes("nessuna generazione AI è autorizzata"), "zero AI budget must be shown as disabled, not as available quota");
assert.ok(conversionAdmin.includes('action === "list_conversion_requests"'), "dedicated endpoint must expose the protected conversion queue");
assert.ok(conversionAdmin.includes('action === "review_conversion_request"'), "dedicated endpoint must expose manual review");
assert.ok(conversionAdmin.includes('query.eq("id", requestId).maybeSingle()'), "notification links must retrieve the exact conversion request");
assert.ok(adminScript.includes("request_id: requestedId || null"), "administration must pass the exact notification request ID to the review endpoint");
assert.ok(conversionAdmin.includes('profile?.role !== "platform_admin"') && conversionAdmin.includes("profile.active !== true"), "conversion review endpoint must enforce active platform_admin authorization");
assert.ok(supabaseConfig.includes("[functions.nextway-conversion-review-admin]") && supabaseConfig.includes("verify_jwt = true"), "conversion review endpoint must require JWT verification at the gateway");
assert.ok(conversionMigration.includes("nextway_review_lead_conversion_request"), "conversion review RPC migration must be included");
assert.ok(conversionMigration.includes("Trigger-only SECURITY DEFINER functions are not public RPC endpoints"), "trigger-only security-definer functions must be documented as internal");
for (const triggerFunction of ["nextway_notify_conversion_request", "nextway_resolve_calendly_inbox_notification", "nextway_notify_facebook_personal_post_scheduled", "nextway_notify_linkedin_post_scheduled", "nextway_notify_calendly_inbox_event", "nextway_notify_scheduled_branding_post"]) {
  assert.ok(conversionMigration.includes(`revoke all on function public.${triggerFunction}() from public, anon, authenticated`), `${triggerFunction} must not be callable as a public RPC`);
}
assert.ok(conversionMigration.includes("auth.uid()"), "conversion review must bind the decision to the authenticated actor");
assert.ok(conversionMigration.includes("nextway_is_platform_admin()"), "conversion review must enforce platform-admin authorization");
assert.ok(conversionMigration.includes("conversionRequestId=' || new.id::text"), "conversion notification must open the exact request");
assert.ok(conversionMigration.includes("calendlyEventId=' || new.id::text"), "Calendly notification must open the exact calendar event");
assert.ok(conversionMigration.includes("postId=' || new.id::text"), "editorial notification must open the exact Personal Branding post");
assert.ok(conversionMigration.includes("nextway_is_platform_admin"), "conversion review RPC must enforce platform_admin");
assert.ok(conversionMigration.includes("reviewed_by = v_actor"), "conversion review must record the authenticated administrator");
assert.ok(conversionMigration.includes("public.nextway_notify_conversion_request()"), "conversion notifications must be reassigned to the administrative recipient");
assert.ok(conversionMigration.includes("p.role::text = 'platform_admin'") && conversionMigration.includes("p.active is true"), "conversion notifications must target active platform administrators");
assert.ok(conversionMigration.includes("nextway_resolve_calendly_inbox_notification"), "handled Calendly events must resolve their inbox notification");
assert.ok(conversionMigration.includes("processing_status in ('matched', 'processed', 'ignored')"), "Calendly notification resolution must preserve failed events for attention");
assert.ok(conversionMigration.includes("nextway_notify_facebook_personal_post_scheduled"), "Facebook manual schedule reminders must be connected to Personal Branding");
assert.ok(conversionMigration.includes("La pubblicazione resta manuale"), "Facebook reminders must never imply automatic publication");
assert.ok(conversionMigration.includes("nextway_notify_linkedin_post_scheduled"), "LinkedIn scheduled posts must create Personal Branding reminders");
assert.ok(conversionMigration.includes("non avvia la pubblicazione"), "LinkedIn reminder must not initiate publication");
assert.ok(notificationScheduler.includes("pg_cron extension"), "notification scheduler must declare its pg_cron prerequisite");
assert.ok(notificationScheduler.includes("*/5 * * * *"), "due activity notifications must be checked every five minutes");
assert.ok(notificationScheduler.includes("nextway_emit_due_lead_activity_notifications"), "scheduler must invoke the due Lead activity notification function");
assert.ok(notificationScheduler.includes("nextway_emit_due_setter_followup_notifications"), "scheduler must invoke the due Setter follow-up notification function");
assert.ok(notificationScheduler.includes("intentionally NOT part of supabase/migrations"), "scheduler activation must remain separate from normal migrations");
assert.ok(conversionMigration.includes("'/nextway-admin.html?conversionRequestId='"), "conversion notification fallback target must be the administration area");

const leadPage = fs.readFileSync("nextway-ai.html", "utf8");
const profile = fs.readFileSync("nextway-profile.js", "utf8");
assert.ok(!leadPage.includes('/nextway-profile.js'), "central profile must be independent from the Lead workspace");
assert.ok(navigation.includes('Profilo e recapiti'), "navigation must expose the central profile");
assert.ok(navigation.includes('/area-profilo/'), "profile navigation must target the standalone central profile area");
assert.ok(profile.includes("'/area-profilo/'"), "central profile must mount on its standalone route");
assert.ok(navigation.includes('Comunicazioni / AI Setter'), "navigation must expose communications");
assert.ok(navigation.includes("#nw-setter"), "communications link must open the AI Setter section");
const setter = fs.readFileSync("nextway-setter.js", "utf8");
assert.ok(setter.includes("nw-setter"), "AI Setter section anchor must be created by its module");
assert.ok(setter.includes("if (window.location.hash === '#nw-setter')"), "AI Setter must handle navigation after its dynamic section is inserted");
assert.ok(setter.includes("panel.scrollIntoView({ behavior: 'auto', block: 'start' })"), "AI Setter must scroll into view after dynamic insertion");

const personalBrandingScript = fs.readFileSync("nextway-personal-branding.js", "utf8");
const evidencePage = fs.readFileSync("nextway-evidenze.html", "utf8");
assert.ok(personalBrandingScript.includes("get('postId')"), "Personal Branding must open the exact post from its notification");
assert.ok(personalBrandingScript.includes("Contenuto aperto dalla notifica NEXTWAY."), "Personal Branding must identify the post opened from a notification");
assert.ok(evidencePage.includes("get('evidenceId')"), "Evidence area must open the exact evidence from its notification");
assert.ok(evidencePage.includes("get('workspaceId')"), "Evidence notification must select the authorized workspace before focusing the evidence");

const calendarPage = fs.readFileSync("nextway-calendar.html", "utf8");
assert.ok(calendarPage.includes("nextway_calendly_webhook_events"), "central calendar must load unmatched Calendly webhook events");
assert.ok(calendarPage.includes("calendlyEventId"), "central calendar must open the exact Calendly event from its notification");
assert.ok(calendarPage.includes("['calendly','Calendly']"), "central calendar must show Calendly events in the month grid");

const homePage = fs.readFileSync("nextway-home.html", "utf8");
assert.ok(homePage.includes('href="/area-personal-branding/"'), "Home Personal Branding tile must use the standalone area route");
assert.ok(homePage.includes('data-notification-area="calendar" href="/nextway-calendar.html"'), "Home calendar tile must expose its notification area");
assert.ok(fs.existsSync("area-personal-branding/index.html"), "standalone Personal Branding route must exist");
assert.ok(fs.existsSync("area-profilo/index.html"), "standalone central profile route must exist");

console.log("NEXTWAY shared navigation and area-specific notification bells: PASS.");

const setterFunction = fs.readFileSync("supabase/functions/nextway-ai-setter/index.ts", "utf8");
assert.ok(adminPage.includes('id="openai-diagnostics-run"'), "admin page must expose the read-only OpenAI diagnostics action");
assert.ok(adminScript.includes('body: { diagnostics: true }'), "admin action must invoke diagnostics mode only");
assert.ok(adminScript.includes('openai-diagnostics-run'), "admin diagnostics action must be wired");
assert.ok(setterFunction.includes('diagnosticProfile?.role !== "platform_admin"'), "OpenAI diagnostics must be restricted server-side to platform_admin");
assert.ok(setterFunction.includes('"OpenAI-Project": "proj_pMgd2L1rQob6RueYuhAiOMWw"'), "OpenAI diagnostics must target the selected OpenAI project");
assert.ok(setterFunction.includes('/v1/models/'), "OpenAI diagnostics must use a read-only model endpoint");
