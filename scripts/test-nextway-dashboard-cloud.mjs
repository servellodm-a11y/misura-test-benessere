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

console.log("NEXTWAY dashboard central cloud archive contract: PASS");
