import assert from "node:assert/strict";
import fs from "node:fs";

const source = fs.readFileSync("nextway-home.js", "utf8");

assert.match(source, /if\(open\)load\(\)/, "opening the notification panel must refresh its contents");
assert.match(source, /const requestedArea=new URLSearchParams\(location.search\)\.get\('area'\)/, "notification center must accept an area filter from shared navigation");
assert.match(source, /const allowedAreas=\[[^\]]*'calendar'[^\]]*\]/, "calendar must be a supported notification filter");
assert.match(source, /calendar:'Calendario'/, "calendar notifications must have a visible area label");
assert.match(source, /crm:'Gestione Lead'/, "legacy CRM notifications must have a visible Lead area label");
assert.match(source, /selectedArea==='lead'\?notificationQuery\.in\('area',\['lead','crm'\]\):notificationQuery\.eq\('area',selectedArea\)/, "Lead filter must include legacy CRM notification records");
assert.match(source, /selectedArea==='lead'\?countQuery\.in\('area',\['lead','crm'\]\):countQuery\.eq\('area',selectedArea\)/, "Lead unread count must include legacy CRM notification records");
assert.match(source, /if\(selectedArea\)\{panel\.hidden=false;button\.setAttribute\('aria-expanded','true'\);\}/, "opening an area bell must automatically show its filtered notification panel");
assert.match(source, /if\(!notifications\.length\)[\s\S]*?else notifications\.forEach/, "empty state must not exit before rendering panel controls");
const emptyState = source.indexOf("if(!notifications.length)");
const refreshButton = source.indexOf("className='nextway-notification-refresh'");
assert.ok(emptyState >= 0 && refreshButton > emptyState, "manual refresh must also be available when there are no notifications");
assert.match(source, /\.update\(\{read_at:new Date\(\)\.toISOString\(\)\}\)\.eq\('id',item\.id\)\.eq\('owner_profile_id',session\.user\.id\)/, "opening a notification must mark it read for its owner before navigation");
assert.match(source, /let destination=safeTarget\(item\.target_url\)/, "notification must start from a validated destination");
assert.match(source, /item\.source_table==='nextway_calendly_webhook_events'[\s\S]*?params\.set\('calendlyEventId',item\.source_id\);destination='\/nextway-calendar\.html'/, "Calendly notifications must open the matching event in the central calendar");
assert.match(source, /item\.source_table==='nextway_lead_conversion_requests'[\s\S]*?params\.set\('conversionRequestId',item\.source_id\);destination='\/nextway-admin\.html'/, "conversion request notifications must open the administrative review area");
assert.match(source, /location\.href=destination\+/, "notification must navigate to its resolved destination and exact target");
assert.match(source, /select\('area'\)\.eq\('owner_profile_id',session\.user\.id\)\.is\('read_at',null\)/, "area badge counts must be based on unread notifications across all areas");

console.log("NEXTWAY notification panel refresh and read-state contract: PASS");

const home = fs.readFileSync("nextway-home.html", "utf8");
for (const path of [
  "/nextway-ai.html",
  "/nextway-motore-ricerca.html",
  "/nextway-ricerca.html",
  "/nextway-analisi.html",
  "/nextway-dashboard.html",
]) {
  const tile = home.match(new RegExp('<a class="tile"[^>]*href="' + path.replace(/[.*+?^${}()|[\]\\]/g, "\\console.log("NEXTWAY notification panel refresh and read-state contract: PASS");") + '"[^>]*>'));
  assert.ok(tile, `home tile for ${path} must exist`);
  assert.match(tile[0], /data-notification-area="lead"/, `home tile for ${path} must show the shared Lead/CRM unread count`);
}

console.log("NEXTWAY home Lead-area notification badge contract: PASS");

