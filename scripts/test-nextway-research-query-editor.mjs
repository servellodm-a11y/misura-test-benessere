import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const page = fs.readFileSync('nextway-ricerca.html', 'utf8');
assert.match(page, /id="query-list"/, 'generated queries must have a dedicated editable area');
assert.match(page, /Query pronte e modificabili/, 'the UI must explain that full queries can be edited');
assert.match(page, /id="extra"/, 'additional keywords remain a separate field');
assert.match(page, /function makeSearchUrl\(value\)/, 'direct search URL builder must exist');
assert.match(page, /https:\/\/www\.google\.com\/search\?q=/, 'Google direct search must be supported');
assert.match(page, /https:\/\/www\.bing\.com\/search\?q=/, 'Bing direct search must be supported');
assert.match(page, /open\.textContent='Apri risultati su '/, 'each query must expose a direct open-results action');
assert.match(page, /editor\.addEventListener\('input'/, 'editing a query must update the query model');
assert.match(page, /open\.href=makeSearchUrl\(editor\.value\)/, 'the open link must use the exact edited query');
assert.match(page, /copy\.addEventListener\('click'/, 'each query must have an independent copy action');
assert.match(page, /target='_blank'/, 'search results must open separately');
assert.match(page, /rel='noopener noreferrer'/, 'external links must be isolated');

const scriptStart = page.indexOf('const $=id=>document.getElementById(id);');
const scriptEnd = page.indexOf('const identitySelect=', scriptStart);
assert.ok(scriptStart >= 0 && scriptEnd > scriptStart, 'research builder script must exist');
const builder = page.slice(scriptStart, scriptEnd);
new vm.Script(builder, { filename: 'nextway-ricerca-query-builder.js' });

assert.match(builder, /1\. Networker operativi/);
assert.match(builder, /2\. Professionisti della vendita diretta/);
assert.match(builder, /3\. Collaboratori e responsabili commerciali/);
assert.match(builder, /-guru -coach -formatore -corso/);
assert.match(builder, /"incaricato alla vendita" OR "distributore indipendente"/);
assert.match(builder, /"team commerciale" OR distributore OR incaricato OR collaboratore/);
assert.ok(builder.includes(String.raw`value.replace(/\s+/g, ' ')`), 'query whitespace must be normalized without corrupting operators');
console.log('NEXTWAY editable multi-query research checks passed.');
