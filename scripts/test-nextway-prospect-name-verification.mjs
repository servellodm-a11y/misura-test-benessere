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
assert.match(review, /nameLabel\.textContent='Nome e cognome'/, 'il campo per correggere il nominativo ha un’etichetta visibile');
assert.match(review, /info\.append\(name, nameLabel, nameInput, meta/, 'l’etichetta è mostrata direttamente sopra il campo nome');
assert.match(review, /const fullNamePattern=\/\^\[\\p\{L\}/, 'la conferma richiede un nome individuale composto');
assert.match(review, /nameInput\.dataset\.manuallyReentered!=='true'/, 'la conferma richiede il reinserimento manuale dopo la lettura della fonte');
assert.match(review, /Apri la fonte originale, verifica il nominativo e riscrivi qui nome e cognome/, 'la UI esplicita il controllo umano obbligatorio');
assert.match(review, /if\(identity\.value==='confirmed'\)x\.name=String\(nameInput\.value\|\|''\)\.trim\(\)/, 'il nome viene aggiornato solo dopo la conferma');
assert.match(review, /Titolo originale della fonte:/, 'il titolo pagina è mostrato separatamente');
assert.match(review, /professionInput\.value=String\(x\.profession\|\|''\)/, 'la professione è modificabile nella revisione rapida');
assert.match(review, /partnerType\.value=String\(x\.partner_type\|\|''\)/, 'il profilo partner è modificabile nella revisione rapida');
assert.match(review, /x\.profession=String\(professionInput\.value\|\|''\)/, 'la professione corretta viene salvata nel Lead');
assert.match(review, /x\.partner_type=String\(partnerType\.value\|\|''\)/, 'il profilo partner corretto viene salvato nel Lead');
assert.match(review, /category\.value='';if\(x\.category_manual_confirmed===true&&\['final_customer','potential_partner','wellness_professional','research_result'\]\.includes\(x\.category\)\)category\.value=x\.category/, 'solo una categoria già confermata manualmente viene preselezionata');
assert.match(review, /const previousIdentity=x\.identity_check\|\|'pending'/, 'la revisione distingue una modifica esplicita dell’identità dallo stato già salvato');
assert.doesNotMatch(review, /x\.qualification='Da approfondire'/, 'la revisione non azzera la qualificazione già presente');
assert.doesNotMatch(review, /x\.manual_review_confirmed=false/, 'la revisione non cancella l’attestazione di revisione manuale');
assert.doesNotMatch(review, /x\.(?:evidence|public_evidence)\s*=/, 'la revisione non modifica le descrizioni o le evidenze originali');

const fullNamePattern = /^[\p{L}][\p{L}'’.-]+(?:\s+[\p{L}][\p{L}'’.-]+)+$/u;
assert.equal(fullNamePattern.test('Ilaria Di Lorenzo'), true);
assert.equal(fullNamePattern.test('Prospect'), false);
assert.equal(fullNamePattern.test('Ilaria Di Lorenzo'), true);
assert.equal(fullNamePattern.test(''), false);
console.log('NEXTWAY prospect name verification: PASS');
