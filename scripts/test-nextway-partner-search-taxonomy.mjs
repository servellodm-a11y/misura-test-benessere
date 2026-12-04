import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("nextway-ricerca.html", "utf8");
const crm = readFileSync("nextway-ai.html", "utf8");
const multiSearch = readFileSync("nextway-motore-ricerca.html", "utf8");
const expected = [
  ["health_wellness", "Professionisti salute e benessere"],
  ["wellness_professionals", "Professionisti wellness"],
  ["entrepreneurs", "Imprenditori"],
  ["networkers", "Networker"],
  ["ex_networkers", "Ex-networker"],
  ["online_work", "Persone che cercano lavoro online"],
  ["second_income", "Persone che cercano una seconda entrata"],
];

for (const [value, label] of expected) {
  assert.ok(html.includes('<option value="' + value + '">' + label + '</option>'), "Missing search segment: " + label);
  assert.ok(html.includes(value + ":mode===\'interest\'?"), "Missing interest/affinity query strategy: " + value);
}
assert.ok(html.includes('<option value="clienti">Candidati clienti'));
const profileStart = html.indexOf("<label>Profilo Partner</label>");
const profileEnd = html.indexOf("</select>", profileStart);
assert.ok(profileStart >= 0 && profileEnd > profileStart, "Partner profile selector must exist");
const profileHtml = html.slice(profileStart, profileEnd);
for (const [value, label] of expected) {
  assert.ok(profileHtml.includes('<option value="' + value + '">' + label + '</option>'), "Missing saved partner profile: " + label);
}
assert.ok(html.includes('<option value="final_customer">Cliente finale</option>'), "Customer classification remains separate");
const crmExpected = [
  ["health_wellness", "Professionisti salute e benessere"],
  ["wellness_professionals", "Professionisti wellness"],
  ["entrepreneurs", "Imprenditori"],
  ["networkers", "Networker"],
  ["ex_networkers", "Ex-networker"],
  ["online_work", "Persone che cercano lavoro online"],
  ["second_income", "Persone che cercano una seconda entrata"],
];
const crmProfileStart = crm.indexOf('<label>Profilo Partner</label>');
const crmProfileEnd = crm.indexOf('</select>', crmProfileStart);
assert.ok(crmProfileStart >= 0 && crmProfileEnd > crmProfileStart, "CRM partner profile selector must exist");
const crmProfile = crm.slice(crmProfileStart, crmProfileEnd);
const crmFilterStart = crm.indexOf('<select id="partnerFilter">');
const crmFilterEnd = crm.indexOf('</select>', crmFilterStart);
assert.ok(crmFilterStart >= 0 && crmFilterEnd > crmFilterStart, "CRM partner archive filter must exist");
const crmFilter = crm.slice(crmFilterStart, crmFilterEnd);
for (const [value, label] of crmExpected) {
  assert.ok(crmProfile.includes('<option value="' + value + '">' + label + '</option>'), "CRM form missing partner profile: " + label);
  assert.ok(crmFilter.includes('<option value="' + value + '">' + label + '</option>'), "CRM filter missing partner profile: " + label);
}

assert.ok(crm.includes("health_wellness:'Professionisti salute e benessere'"), "CRM archive display labels must support new partner keys");

const multiSearchStart = multiSearch.indexOf('<select id="segment">');
const multiSearchEnd = multiSearch.indexOf("</select>", multiSearchStart);
assert.ok(multiSearchStart >= 0 && multiSearchEnd > multiSearchStart, "Multi-search segment selector must exist");
const multiSearchOptions = multiSearch.slice(multiSearchStart, multiSearchEnd);
for (const [value, label] of expected) {
  assert.ok(multiSearchOptions.includes('<option value="' + value + '">' + label + '</option>'), "Multi-search missing canonical segment: " + label);
}
assert.ok(multiSearchOptions.includes('<option value="customers">Potenziali clienti interessati al benessere</option>'), "Multi-search customer path must remain separate");
assert.ok(multiSearch.includes('health_wellness:"wellness_pro"') && multiSearch.includes('wellness_professionals:"wellness"'), "Multi-search must map canonical professional categories to distinct legacy query sets");
assert.ok(multiSearch.includes('networkers:"networker"') && multiSearch.includes('ex_networkers:"exnetworker"'), "Multi-search must preserve networker and ex-networker query compatibility");
assert.ok(multiSearch.includes("templates.online_work=[") && multiSearch.includes("online_work:[") && multiSearch.includes('second_income:"side_income"'), "Online work and second income must use distinct query strategies");
assert.ok(multiSearch.includes("selected==='online_work'&&explicitOnline") && multiSearch.includes("segment='online_work'"), "Online work classification must require an explicit signal");
assert.ok(multiSearch.includes("selected==='networker'&&networkerDeclared") && multiSearch.includes("segment='networkers'"), "Networker classification must require declared current activity");
const multiSearchScripts = [...multiSearch.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.ok(multiSearchScripts.length >= 1, "Expected inline multi-search script");
multiSearchScripts.forEach((script) => assert.doesNotThrow(() => new Function(script[1]), "Inline multi-search script must parse"));

const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length, 1, "Expected one inline search/capture script");
assert.doesNotThrow(() => new Function(scripts[0][1]), "Inline search script must parse");

console.log("NEXTWAY universal partner search taxonomy: 7 partner segments, customer path separation, CRM form/filter alignment and inline syntax PASS");
