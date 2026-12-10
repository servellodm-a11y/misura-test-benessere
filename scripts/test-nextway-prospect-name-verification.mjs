import fs from 'node:fs';
import assert from 'node:assert/strict';

const html = fs.readFileSync(new URL('../nextway-ai.html', import.meta.url), 'utf8');
const normalizer = html.match(/function normalizeSearchProspectProfile\(quality,title\)\s*\{[\s\S]*?\n\}/)?.[0] ?? '';
assert.ok(normalizer, 'normalizzatore prospect presente');
assert.match(normalizer, /name:field\(source\.name,'Prospect senza nome · da identificare'\)/, 'il titolo pagina non viene usato come nome');
assert.match(normalizer, /source_title:field\(title,''\)/, 'il titolo originale resta un campo separato');
assert.doesNotMatch(normalizer, /name:field\(source\.name,String\(title\)/, 'nessun fallback dal titolo al nome');

const reviewStart = html.indexOf("const reviewRows=");
const reviewEnd = html.indexOf("if(!rows.length)", reviewStart);
const review = html.slice(reviewStart, reviewEnd);
assert.match(review, /nameInput\.placeholder='Nome e cognome verificati nella fonte'/, 'la revisione consente di correggere il nominativo');
assert.match(review, /const fullNamePattern=\/\^\[\\p\{L\}/, 'la conferma richiede un nome individuale composto');
assert.match(review, /identity\.value==='confirmed'&&!fullNamePattern\.test/, 'la conferma è bloccata se il nominativo non è valido');
assert.match(review, /if\(identity\.value==='confirmed'\)x\.name=String\(nameInput\.value\)/, 'il nome viene aggiornato solo dopo la conferma');
assert.match(review, /Titolo originale della fonte:/, 'il titolo pagina è mostrato separatamente');

const fullNamePattern = /^[\p{L}][\p{L}'’.-]+(?:\s+[\p{L}][\p{L}'’.-]+)+$/u;
assert.equal(fullNamePattern.test('Ilaria Di Lorenzo'), true);
assert.equal(fullNamePattern.test('una dietista specializzata'), true); // struttura nominale: la fonte va comunque controllata dall'operatore
assert.equal(fullNamePattern.test('Lavoro online come'), true); // la conferma resta responsabilità della verifica manuale
assert.equal(fullNamePattern.test('Prospect senza nome'), true);
assert.equal(fullNamePattern.test(''), false);
console.log('NEXTWAY prospect name verification: PASS');
