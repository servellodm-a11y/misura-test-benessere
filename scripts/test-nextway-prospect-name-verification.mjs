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
assert.match(html, /function persist\(options=\{\}\)[\s\S]*?localStorage\.setItem\(key,serialized\)[\s\S]*?localStorage\.getItem\(key\)[\s\S]*?saved!==serialized/, 'il salvataggio locale rilegge e verifica i dati scritti');
assert.match(review, /feedback\.id='nw-review-feedback'/, 'il messaggio di esito ha un riferimento stabile dopo il ridisegno della UI');
assert.match(review, /result=persist\(\{redraw:false\}\)[\s\S]*?draw\(\)[\s\S]*?Salvataggio verificato:[\s\S]*?getElementById\('nw-review-feedback'\)/, 'la conferma viene mostrata solo dopo scrittura verificata e ridisegno della UI');
assert.match(review, /previousStoredArchive=localStorage\.getItem\(archiveKey\)[\s\S]*?localStorage\.removeItem\(archiveKey\)|localStorage\.setItem\(archiveKey,previousStoredArchive\)/, 'il salvataggio conserva e ripristina lo snapshot precedente se la scrittura non riesce');
assert.match(review, /if\(current!==previousStoredArchive\)/, 'il ripristino dello storage avviene solo se il contenuto è cambiato');
assert.match(review, /catch\(error\)[\s\S]*?data=JSON\.parse\(previousArchive\)[\s\S]*?SALVATAGGIO NON RIUSCITO/, 'in caso di errore i valori in memoria vengono ripristinati e l’utente riceve un errore esplicito');

const fullNamePattern = /^[\p{L}][\p{L}'’.-]+(?:\s+[\p{L}][\p{L}'’.-]+)+$/u;
assert.equal(fullNamePattern.test('Ilaria Di Lorenzo'), true);
assert.equal(fullNamePattern.test('Prospect'), false);
assert.equal(fullNamePattern.test('Ilaria Di Lorenzo'), true);
assert.equal(fullNamePattern.test(''), false);
const centralPrepareStart = html.indexOf("function prepareCentralProspect(item,workspaceId){");
const centralPrepareEnd = html.indexOf("\nel('loadCentralProspects')", centralPrepareStart);
const centralPrepare = html.slice(centralPrepareStart, centralPrepareEnd);
assert.ok(centralPrepareStart >= 0 && centralPrepareEnd > centralPrepareStart,
  'central prospect transfer handler is present');
assert.match(centralPrepare, /!duplicate\.cloud_id&&duplicate\.identity_check!==['"]confirmed['"]&&duplicate\.manual_review_confirmed!==true&&duplicate\.status===['"]Da verificare['"]&&duplicate\.category===['"]research_result['"]/,
  'only unsynchronized, unverified research-result duplicates may be refreshed');
assert.match(centralPrepare, /mergeSearchProspectDuplicate\(duplicate,metadata,\{url,title:source\.title\|\|name,evidence_quality:\{prospect_profile:incomingProfile\}\},\[\]\)/,
  'the existing local draft is refreshed through the provenance-aware merge');
const duplicateMergeStart = html.indexOf('function mergeSearchProspectDuplicate(');
const duplicateMergeEnd = html.indexOf('window.NEXTWAY_LOCAL_ARCHIVE=', duplicateMergeStart);
const duplicateMerge = html.slice(duplicateMergeStart, duplicateMergeEnd);
assert.ok(duplicateMergeStart >= 0 && duplicateMergeEnd > duplicateMergeStart,
  'provenance-aware duplicate merge helper is present');
assert.match(duplicateMerge, /if\(!current\|\|stillSystemManaged\)\{lead\[leadField\]=next;previous\[keys\.stored\]=next;\}/,
  'source-derived values refresh empty or system-managed fields without overwriting user-edited values');
assert.match(duplicateMerge, /oldEntry\?\.status==='manually_verified'&&oldEntry\.manual_verified===true&&nextEntry\?\.status!=='manually_verified'\)continue/,
  'a manually verified field is protected from unverified incoming data');
assert.match(duplicateMerge, /mergedProfile\.field_provenance=mergedProvenance/,
  'the duplicate merge retains field-level provenance');
assert.match(centralPrepare, /persist\(\{redraw:false\}\)/,
  'the refreshed local draft must be persisted and verified before being reopened');
assert.match(centralPrepare, /openExistingLocalLead\(duplicate\)/,
  'the refreshed record must be reopened instead of creating a duplicate');
assert.doesNotMatch(centralPrepare, /^\s*duplicate\.(?:cloud_id|identity_check|manual_review_confirmed|status|category)\s*=(?!=)/m,
  'refreshing a draft must not change synchronization or human-review gates');
console.log('NEXTWAY prospect name verification: PASS');


const searchHtml = fs.readFileSync(new URL('../nextway-motore-ricerca.html', import.meta.url), 'utf8');
const profileStart = searchHtml.indexOf('function buildProspectProfile(');
const profileEnd = searchHtml.indexOf('function canonicalProspectUrl(', profileStart);
assert.ok(profileStart >= 0 && profileEnd > profileStart, 'estrattore profilo prospect presente');
const profileSandbox = { safeUrl: value => String(value || '') };
const profileSource = searchHtml.slice(profileStart, profileEnd) + ';this.buildProspectProfile=buildProspectProfile;';
await import('node:vm').then(({default: vm}) => vm.runInNewContext(profileSource, profileSandbox));
const buildProfile = profileSandbox.buildProspectProfile;
const verifiedAssessment = { individual: true, score: 90, entityType: 'Possibile profilo individuale' };
const target = { primary: 'Professionista coerente', segment: 'health_wellness', confidence: 'media' };
const contacts = { emails: [], phones: [], whatsapp: [], socials: [] };

const badFragment = buildProfile('una dietista specializzata', 'una dietista specializzata in nutrizione sportiva', '', 'https://linkedin.com/in/example', contacts, verifiedAssessment, target);
assert.equal(badFragment.name, 'Non rilevato con certezza', 'una descrizione in minuscolo non può diventare nome proprio');
assert.equal(badFragment.name_candidate, '');

const badWorkFragment = buildProfile('Lavoro online come', 'Lavoro online come networker', '', 'https://linkedin.com/in/example2', contacts, verifiedAssessment, target);
assert.equal(badWorkFragment.name, 'Non rilevato con certezza', 'un frammento di frase non può diventare nominativo');

const profileText = '# Eleonora Sundas\n\n**Headline:** Dietista Nutrizionista specializzata in nutrizione sportiva e clinica\n**Current role:** Dietista Nutrizionista\n**Current company:** Studio Alfa\n**Location:** Roma, Lazio, Italia';
const goodProfile = buildProfile('una dietista specializzata', 'Profilo professionale', profileText, 'https://linkedin.com/in/eleonora', contacts, verifiedAssessment, target);
assert.equal(goodProfile.name, 'Eleonora Sundas', 'il nominativo viene recuperato dall’intestazione esplicita della fonte');
assert.equal(goodProfile.profession, 'Dietista', 'la professione viene letta dal campo Headline strutturato');
assert.equal(goodProfile.organization, 'Studio Alfa', 'l’organizzazione viene letta solo da un campo esplicito');
assert.equal(goodProfile.location, 'Roma, Lazio, Italia', 'la località viene letta dal campo Location');

const selfDeclared = buildProfile('Professionista wellness', 'Mi chiamo Paolo Falco e sono osteopata', 'Mi chiamo Paolo Falco. Sono osteopata.', 'https://example.com/paolo', contacts, verifiedAssessment, target);
assert.equal(selfDeclared.name, 'Paolo Falco', 'una dichiarazione “mi chiamo” con nome proprio è utilizzabile');
assert.equal(selfDeclared.profession, 'Osteopata', 'il ruolo viene estratto dal titolo o dalla dichiarazione strutturata');
assert.equal(selfDeclared.organization, 'Non rilevata', '“il mio studio” non viene trasformato in un nome aziendale');

const unverified = buildProfile('Eleonora Sundas - Dietista', '', '', 'https://linkedin.com/in/eleonora', contacts, { individual: false, score: 90, entityType: 'Identità individuale non confermata' }, target);
assert.equal(unverified.name, 'Non rilevato con certezza', 'il nome candidato non diventa identità confermata quando la fonte non è classificata come profilo individuale');
assert.equal(unverified.name_candidate, 'Eleonora Sundas');
