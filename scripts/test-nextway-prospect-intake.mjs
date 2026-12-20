import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const html = await readFile(new URL('../nextway-ai.html', import.meta.url), 'utf8');
function extract(start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a);
  assert.notEqual(a, -1, `missing source: ${start}`);
  assert.notEqual(b, -1, `missing source boundary: ${end}`);
  return html.slice(a, b);
}
const nameSource = extract('function isPlausiblePersonName', 'function phoneCandidateNeedsReview');
const phoneSource = extract('function phoneCandidateNeedsReview', 'function normalizeSearchProspectProfile');
const context = {};
vm.runInNewContext(nameSource + '\n' + phoneSource, context);

for (const name of ['Marella Santoni', 'Gianluca Sasso', 'Simona Caffi', 'Paolo Falco']) {
  assert.equal(context.isPlausiblePersonName(name), true, `valid name rejected: ${name}`);
}
for (const fragment of ['Lavoro online come', 'sempre stato in', 'biblioteche dove puoi', '277082236', '']) {
  assert.equal(context.isPlausiblePersonName(fragment), false, `fragment accepted as name: ${fragment}`);
}
assert.equal(context.phoneCandidateNeedsReview('277082236', 'https://linkedin.com/in/profilo/277082236'), true);
assert.equal(context.phoneCandidateNeedsReview('277082236', 'https://example.com/profile'), true);
assert.equal(context.phoneCandidateNeedsReview('+39 02 1234 5678', 'https://example.com/profile'), false);

assert.match(html, /name:isPlausiblePersonName\(rawSource\.name\)\?rawSource\.name:''/);
assert.match(html, /phones:Array\.isArray\(rawContacts\.phones\)\?rawContacts\.phones\.filter\(x=>typeof x==='string'&&!phoneCandidateNeedsReview\(x,url\)\)/);

const normalizeSource = extract('function normalizeSearchProspectProfile', 'function getCommercialQualification');
const normalizeContext = {};
vm.runInNewContext(normalizeSource + '\\nthis.normalizeSearchProspectProfile=normalizeSearchProspectProfile;', normalizeContext);
const genericTitleProfile = normalizeContext.normalizeSearchProspectProfile({
  prospect_profile: {
    name: 'Lavoro online come',
    name_candidate: 'Marella Santoni',
    name_source: 'Titolo pagina',
    profession: 'Networker',
    identity_status: 'Identità da verificare'
  }
}, 'Lavoro online come | Profilo pubblico');
assert.equal(genericTitleProfile.name, 'Prospect senza nome · da identificare');
assert.equal(genericTitleProfile.name_candidate, 'Marella Santoni');
assert.equal(genericTitleProfile.source_title, 'Lavoro online come | Profilo pubblico');
const validProfile = normalizeContext.normalizeSearchProspectProfile({
  prospect_profile: { name: 'Gianluca Sasso', name_candidate: 'Simona Caffi' }
}, 'Gianluca Sasso · Professionista');
assert.equal(validProfile.name, 'Gianluca Sasso');
assert.equal(validProfile.name_candidate, 'Simona Caffi');

console.log('NEXTWAY prospect intake: test superati');
