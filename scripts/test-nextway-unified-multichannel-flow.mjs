import assert from "node:assert/strict";
import fs from "node:fs";

const profile = fs.readFileSync("nextway-profile.js", "utf8");
const cloud = fs.readFileSync("nextway-cloud.js", "utf8");
const messaging = fs.readFileSync("nextway-messaging-ui.js", "utf8");
const setter = fs.readFileSync("nextway-ai.html", "utf8");
const search = fs.readFileSync("nextway-motore-ricerca.html", "utf8");
const migration = fs.readFileSync("supabase/migrations/20261218100000_nextway_public_website_profile.sql", "utf8");

assert.ok(migration.includes("website_url text not null"), "central profile must persist the public website");
assert.ok(migration.includes("https://misura-test-benessere.netlify.app/"), "the user's public site must be the initial profile value");
assert.ok(profile.includes('name="website_url"'), "the central profile editor must expose the website field");
assert.ok(cloud.includes("website_url:url('website_url')"), "the central profile API must validate and save the website URL");
assert.ok(cloud.includes("website_url,calendly_url"), "the central profile API must read the website URL");
assert.ok(messaging.includes("profile.website_url"), "the communications center must display the central website");
assert.ok(setter.includes("websiteInterest.checked=false"), "website insertion must be opt-in per message draft");
assert.ok(setter.includes("profile?.website_url"), "the Setter must read the website from the central profile");
assert.ok(setter.includes("I collegamenti selezionati sono aggiunti solo a questa copia visualizzata."), "the Setter must confirm website insertion into the draft");
assert.ok(search.includes("Verifica altre fonti della stessa persona"), "prospects must expose a cross-source verification section");
for (const domain of ["site:linkedin.com/in", "site:facebook.com", "site:instagram.com"]) assert.ok(search.includes(domain), "missing cross-source search domain: " + domain);
for (const channel of ["email", "telefono", "WhatsApp", "wa.me"]) assert.ok(search.includes(channel), "missing public contact discovery channel: " + channel);
assert.ok(search.includes("non viene consumato alcun credito Tavily"), "manual cross-source verification must not spend provider units");
assert.ok(setter.includes("Nessun invio effettuato"), "all changes must remain draft-only");
assert.ok(!/provider_dispatch_enabled\\s*:\\s*true/.test(messaging), "no automatic provider dispatch may be enabled");
console.log("NEXTWAY unified public-site and multichannel prospect flow: PASS");
