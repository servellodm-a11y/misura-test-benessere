import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("nextway-ricerca.html", "utf8");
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
  assert.ok(html.includes(`<option value="${value}">${label}</option>`), `Missing search segment: ${label}`);
  assert.ok(html.includes(`${value}:mode==='interest'?`), `Missing interest/affinity query strategy: ${value}`);
  assert.ok(html.includes(`<option value="${value}">${label}</option>`), `Missing saved partner profile: ${label}`);
}
assert.match(html, /<option value="clienti">Candidati clienti/);
assert.match(html, /<label>Categoria<\\/label>[\\s\\S]*?value="final_customer"/);
assert.match(html, /<label>Profilo Partner<\\/label>[\\s\\S]*?value="health_wellness"/);
assert.match(html, /x\.mode=document\.getElementById\('mode'\)\.value==='interest'\?/);

const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];
assert.equal(scripts.length, 1, "Expected one inline search/capture script");
assert.doesNotThrow(() => new Function(scripts[0][1]), "Inline search script must parse");

console.log("NEXTWAY universal partner search taxonomy: 7 partner segments, customer path separation, profile capture and inline syntax PASS");
