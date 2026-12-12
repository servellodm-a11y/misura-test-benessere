import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../nextway-ai.html", import.meta.url), "utf8");

assert.match(html, /nw-lead-layout/);
assert.match(html, /nw-form-disclosure/);
assert.match(html, /nw-advanced-filters/);
assert.match(html, /nw-archive-tools/);
assert.match(html, /applyLeadManagementLayout\(\)/);
assert.match(html, /demo-layout/);
assert.match(html, /demo-form-disclosure/);
assert.match(html, /Nuovo Lead · Apri il modulo di inserimento/);
assert.match(html, /demo-advanced-filters/);
assert.match(html, /Filtri avanzati/);
assert.match(html, /demo-archive-tools/);
assert.match(html, /Strumenti archivio, importazione e backup/);
assert.match(html, /grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
assert.match(html, /@media\(max-width:650px\)/);
assert.match(html, /layout\.append\(formDisclosure\)/);
assert.match(html, /Array\.from\(filters\.querySelectorAll\('select'\)\)/);
assert.match(html, /document\.querySelectorAll\('button,input,select,textarea'\)\.forEach\(control=>\{control\.disabled=true;\}\)/);
assert.doesNotMatch(html, /demoCard\.scrollIntoView/);
assert.match(html, /public_contacts:\{emails:\[\],phones:\[\],whatsapp:\[\],socials:\[\]\}/);
assert.match(html, /commercial_qualification:\{status:'Da approfondire'/);
assert.match(html, /direct_contact_count:0/);
assert.match(html, /La fonte \.invalid è fittizia e non contiene recapiti reali/);
console.log("NEXTWAY Lead management restyle: PASS (17 assertions)");
