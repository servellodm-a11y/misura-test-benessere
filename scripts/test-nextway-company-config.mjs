import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const configSource = fs.readFileSync('nextway-company-config.js', 'utf8');
const sandbox = { window: {} };
vm.runInNewContext(configSource, sandbox);
const config = sandbox.window.NEXTWAY_COMPANY_CONFIG;

assert.equal(config?.activeCompanyId, 'zinzino');
assert.equal(config?.active?.id, 'zinzino');
assert.equal(config?.active?.name, 'Zinzino');
// Convert the VM array to a host-realm array before strict deep comparison.
assert.deepEqual([...Object.keys(config.companies)], ['zinzino']);

const channels = config.active.consultantChannels;
assert.equal(channels?.generalWellnessWebsite?.url, 'https://misura-test-benessere.netlify.app');
assert.equal(channels?.generalWellnessWebsite?.companyBranding, 'neutro');
assert.equal(channels?.zinzinoReplicaWebsite?.url, 'https://www.zinzino.com/2017234122');
assert.equal(channels?.zinzinoReplicaWebsite?.companyBranding, 'Zinzino');
assert.notEqual(channels.generalWellnessWebsite.url, channels.zinzinoReplicaWebsite.url);

const requiredSegments = [
  'customers', 'wellness_pro', 'wellness_networker', 'new_networker',
  'other_networker', 'exnetworker', 'entrepreneur', 'side_income',
  'business_seeking'
];
for (const segment of requiredSegments) {
  assert.ok(Array.isArray(config.active.searchModifiers[segment]), `Missing Zinzino search modifiers: ${segment}`);
  assert.ok(config.active.searchModifiers[segment].length > 0, `Empty Zinzino search modifiers: ${segment}`);
}

const expectedMaterialStatuses = {
  productCatalogue: 'presente_parziale_approvato',
  compensationPlan: 'presente_approvato_calcoli_disabilitati',
  productTraining: 'presente_parziale_approvato',
  complianceGuidelines: 'presente_parziale',
  brandPresentation: 'non_rilevato'
};
for (const [key, expectedStatus] of Object.entries(expectedMaterialStatuses)) {
  assert.equal(config.active.officialMaterials[key]?.status, expectedStatus, `Official material status must reflect the approved workspace documentation: ${key}`);
}

const searchHtml = fs.readFileSync('nextway-motore-ricerca.html', 'utf8');
const archiveHtml = fs.readFileSync('nextway-ai.html', 'utf8');
assert.ok(searchHtml.includes('<script src="/nextway-workspace-commercial-config.js"></script>'));
assert.ok(searchHtml.includes('let activeCompany=null;'));
assert.ok(searchHtml.includes("async function loadWorkspaceCommercialConfig(supabaseClient,workspaceId)"));
assert.ok(searchHtml.includes("supabaseClient.rpc('nextway_get_workspace_commercial_config'"));
assert.ok(searchHtml.includes("const {c,s}=await window.NEXTWAY_CLOUD.active()"));
assert.ok(searchHtml.includes("c.rpc('nextway_list_accessible_workspaces')"));
assert.ok(searchHtml.includes('await applySelectedWorkspace(c,select.value)'));
assert.ok(searchHtml.includes('await loadWorkspaceCommercialConfig(c,workspaceId)'));
assert.ok(!searchHtml.includes("s.rpc('nextway_list_accessible_workspaces')"));
assert.ok(!searchHtml.includes('loadWorkspaceCommercialConfig(s,searchWorkspaceId)'));
assert.ok(searchHtml.includes('setWorkspaceCommercialStatus'));
assert.ok(!searchHtml.includes("company_id:activeCompany?.id||'zinzino'"));
assert.ok(searchHtml.includes('const companyTerms=activeCompany?.searchModifiers?.[seg]||[]'));
assert.ok(searchHtml.includes('function createMessageDraftPanel('));
assert.ok(searchHtml.includes('Come desideri approcciare questa persona?'),'The message panel must let the operator choose the commercial approach per prospect');
assert.ok(searchHtml.includes("['customer','Come potenziale cliente']"));
assert.ok(searchHtml.includes("['professional','Come professionista']"));
assert.ok(searchHtml.includes("['partner','Come potenziale partner']"));
assert.ok(searchHtml.includes('function buildDrafts(mode)'),'Draft content must be rebuilt from the selected approach');
assert.ok(searchHtml.includes("approach.addEventListener('change',refresh)"),'Changing the approach must refresh the message draft');
assert.ok(searchHtml.includes('Agente AI pensato per supportare la ricerca dei contatti'),'Partner messages must communicate the operational value of the AI Agent');

assert.ok(searchHtml.includes('Sito da proporre (facoltativo)'));
assert.ok(searchHtml.includes('Nessun link — consigliato per il primo contatto'));
assert.ok(searchHtml.includes('Misura Test Benessere') || searchHtml.includes('generalWellnessWebsite'));
assert.ok(searchHtml.includes('Per approfondire, qui trova il mio riferimento:'));
assert.ok(searchHtml.includes("linkSelect.value='none'"),'The first-contact generator must default to no website link for every prospect segment');
assert.ok(searchHtml.includes('formazione, affiancamento e strumenti digitali'), 'The partner message must communicate training, accompaniment and practical tools');
assert.ok(searchHtml.includes('un Agente AI'), 'The partner message must explain the availability of an AI Agent as operational support');
assert.ok(searchHtml.includes('Non sostituisce il lavoro personale'), 'The AI Agent must be described as support, not as an autonomous replacement for the partner');
assert.ok(!searchHtml.includes('linkSelect.value=recommended'),'A website must never be auto-selected for the first contact');
assert.ok(!searchHtml.includes("explicitZinzinoInterest?'replica':'none'"),'A brand mention in source content must not auto-attach a company website');
assert.ok(searchHtml.includes('const detectedRole=rolePatterns.find'));
assert.ok(searchHtml.includes('const personalizedLine=detectedRole'));
assert.ok(searchHtml.includes('const rankedResults=(group.results||[])'));
assert.ok(searchHtml.includes('entityType,identity'));
assert.ok(searchHtml.includes('id="daily-summary"'));
assert.ok(searchHtml.includes('id="exportDaily"'));
assert.ok(searchHtml.includes('Esegui 1 ricerca · fino a 10 risultati'),'The search UI must disclose the operational result limit');
assert.ok(searchHtml.includes('const SEARCH_MAX_RESULTS=10;'),'The search module must define one authoritative ten-result limit');
assert.ok(searchHtml.includes('max_results:SEARCH_MAX_RESULTS'),'A single search execution must request the authoritative ten-result limit');
assert.ok(searchHtml.includes('dailyProspects.push('));
assert.ok(searchHtml.includes('function buildProspectProfile('));
assert.ok(searchHtml.includes('Scheda prospect · '));
assert.ok(searchHtml.includes('Priorità di verifica: '));
assert.ok(searchHtml.includes('prospect_profile:profile'));
assert.ok(searchHtml.includes('SCHEDA PROSPECT · revisione umana obbligatoria'));
assert.ok(searchHtml.includes('DOCUMENTATO NELLA FONTE (dichiarazioni, non fatti verificati)'));
assert.ok(searchHtml.includes('INTERPRETAZIONE NEXTWAY (non accertata)'));
assert.ok(searchHtml.includes('DA VERIFICARE MANUALMENTE:'));
assert.ok(searchHtml.includes("'priorita_verifica'"));
assert.ok(searchHtml.includes('p.profile?.profession'));
assert.ok(searchHtml.includes('p.profile?.organization'));
assert.ok(searchHtml.includes('p.profile?.location'));
assert.ok(searchHtml.includes('function assessProfessionalActivity('));
assert.ok(searchHtml.includes('activity_status:assessment?.activity_status'));
assert.ok(searchHtml.includes("kind:'Attività professionale'"));
const activityStart=searchHtml.indexOf('function assessProfessionalActivity(');
const activityEnd=searchHtml.indexOf('function assessSearchEvidence(',activityStart);
assert.ok(activityStart>=0&&activityEnd>activityStart,'Professional activity evidence helper must exist');
const activityContext={};
vm.runInNewContext(searchHtml.slice(activityStart,activityEnd)+';this.assessProfessionalActivity=assessProfessionalActivity;',activityContext);
const assessProfessionalActivity=activityContext.assessProfessionalActivity;
const currentActivity=assessProfessionalActivity('Mario Rossi | Nutrizionista','Attualmente lavoro come nutrizionista presso Studio Alfa','');
assert.equal(currentActivity.status,'segnale_attivita_attuale');
assert.equal(currentActivity.source,'Descrizione del risultato');
assert.equal(currentActivity.verified,false,'A current-activity phrase is a signal, not independent verification');
const pastActivity=assessProfessionalActivity('Mario Rossi | Networker','In passato ero distributore, ma ho lasciato il network marketing','');
assert.equal(pastActivity.status,'possibile_attivita_passata','Past activity must not be presented as current');
const unknownActivity=assessProfessionalActivity('Mario Rossi | Professionista','Consulenze e contenuti sul benessere','');
assert.equal(unknownActivity.status,'non_documentata','Generic professional content must not imply current activity');
assert.ok(searchHtml.includes('function assessNetworkerActivity('));
assert.ok(searchHtml.includes('networker_activity_status:assessment?.networker_activity_status'));
const networkerStart=searchHtml.indexOf('function assessNetworkerActivity(');
const networkerEnd=searchHtml.indexOf('function assessSearchEvidence(',networkerStart);
assert.ok(networkerStart>=0&&networkerEnd>networkerStart,'Networker activity helper must exist');
const networkerContext={};
vm.runInNewContext(searchHtml.slice(networkerStart,networkerEnd)+';this.assessNetworkerActivity=assessNetworkerActivity;',networkerContext);
const assessNetworkerActivity=networkerContext.assessNetworkerActivity;
const activeNetworker=assessNetworkerActivity('Profilo di Mario Rossi','Sono un networker attivo e sviluppo la mia attività di network marketing','');
assert.equal(activeNetworker.status,'dichiarazione_attivita_attuale','First-person active business declaration should be distinguished');
assert.equal(activeNetworker.source,'Descrizione del risultato');
assert.equal(activeNetworker.verified,false,'A declaration is not proof of ongoing activity');
const pastNetworker=assessNetworkerActivity('Profilo di Mario Rossi','In passato lavoravo nel network marketing, ma ho lasciato','');
assert.equal(pastNetworker.status,'possibile_attivita_passata','Past experience must not be classified as current');
const mentionedNetworker=assessNetworkerActivity('Articolo sul network marketing','Il network marketing è un modello di vendita diretta','');
assert.equal(mentionedNetworker.status,'solo_menzione','An article mentioning the industry is not an active networker');
const genericNetworker=assessNetworkerActivity('Profilo professionale','Mi occupo di benessere e consulenza','');
assert.equal(genericNetworker.status,'non_documentata','Generic wellness content must not imply network marketing activity');
const profileStart=searchHtml.indexOf('function buildProspectProfile(');
const profileEnd=searchHtml.indexOf('function canonicalProspectUrl(',profileStart);
assert.ok(profileStart>=0&&profileEnd>profileStart,'Prospect profile extraction helper must exist');
const crmTransfer2026VmContext={URL,safeUrl:value=>{try{return new URL(String(value||'')).href}catch{return ''}}};
vm.runInNewContext(searchHtml.slice(profileStart,profileEnd)+';this.buildProspectProfile=buildProspectProfile;',crmTransfer2026VmContext);
const sampleProfile=crmTransfer2026VmContext.buildProspectProfile('Mario Rossi | Nutrizionista','Mi chiamo Mario Rossi, lavoro come nutrizionista presso Studio Alfa, riceve a Milano. Email mario@example.it','', 'https://www.linkedin.com/in/mario-rossi',{emails:['mario@example.it'],phones:[],whatsapp:[],socials:[]},{individual:true,score:92,role:'Professionista salute e benessere'},{primary:'Potenziale partner',segment:'wellness_pro',confidence:'media',role:'Professionista salute e benessere'});
assert.equal(sampleProfile.name,'Mario Rossi');
assert.equal(sampleProfile.profession,'Nutrizionista');
assert.equal(sampleProfile.organization,'Studio Alfa');
assert.equal(sampleProfile.location,'Milano');
assert.equal(sampleProfile.priority,'Alta · verifica prioritaria');
assert.equal(sampleProfile.source_domain,'linkedin.com');
assert.equal(sampleProfile.public_contact_count,1);
const incompleteProfile=crmTransfer2026VmContext.buildProspectProfile('Profilo senza nome','Contenuto generico sul benessere','', 'https://example.org/page',{emails:[],phones:[],whatsapp:[],socials:[]},{individual:false,score:20},{primary:'Da qualificare',segment:'unclassified',confidence:'bassa'});
assert.equal(incompleteProfile.name,'Non rilevato con certezza');
assert.equal(incompleteProfile.profession,'Non confermata');
assert.equal(incompleteProfile.priority,'Da approfondire');

assert.ok(searchHtml.includes('motivazione'));
assert.ok(searchHtml.includes('messaggio_primo_contatto'));
assert.ok(searchHtml.includes("$('exportDaily').addEventListener"));
const dedupeStart=searchHtml.indexOf('function canonicalProspectUrl(');
const dedupeEnd=searchHtml.indexOf('function classifyProspectTarget(',dedupeStart);
const dedupeContext={URL};
vm.runInNewContext(searchHtml.slice(dedupeStart,dedupeEnd)+';this.canonicalProspectUrl=canonicalProspectUrl;this.buildProspectDedupeKey=buildProspectDedupeKey;this.buildProspectIdentityKeys=buildProspectIdentityKeys;',dedupeContext);
assert.equal(dedupeContext.canonicalProspectUrl('https://www.example.com/person/?utm_source=test#bio'),'https://example.com/person');
assert.equal(dedupeContext.canonicalProspectUrl('https://example.com/person'),'https://example.com/person');
assert.equal(dedupeContext.buildProspectDedupeKey('https://www.linkedin.com/in/mario-rossi/?trk=public','Mario Rossi',{individual:true,identityScore:35},{role:'Professionista salute e benessere'}),dedupeContext.buildProspectDedupeKey('https://linkedin.com/in/mario-rossi','Mario Rossi',{individual:true,identityScore:35},{role:'Professionista salute e benessere'}));
assert.notEqual(dedupeContext.buildProspectDedupeKey('https://site-a.example/mario','Mario Rossi',{individual:true,identityScore:35},{role:'Nutrizionista'}),dedupeContext.buildProspectDedupeKey('https://site-b.example/mario','Mario Rossi',{individual:true,identityScore:35},{role:'Nutrizionista'}),'Name and role alone must never merge people across different URLs');
assert.equal(dedupeContext.buildProspectDedupeKey('https://site-a.example/mario','Mario Rossi',{individual:true,identityScore:35},{role:'Nutrizionista'}, {emails:['mario@example.it']}),dedupeContext.buildProspectDedupeKey('https://site-b.example/profilo','M. Rossi',{individual:false,identityScore:10},{role:'Nutrizionista'}, {emails:['MARIO@example.it']}),'Matching public email must identify the same prospect across URLs');
assert.equal(dedupeContext.buildProspectDedupeKey('https://site-a.example/mario','Mario Rossi',{individual:true,identityScore:35},{role:'Nutrizionista'}, {phones:['+39 333 123 4567']}),dedupeContext.buildProspectDedupeKey('https://site-b.example/profilo','Mario Rossi',{individual:false,identityScore:10},{role:'Nutrizionista'}, {phones:['0039 333 123 4567']}),'Matching normalized phone must identify the same prospect across URLs');
assert.ok(dedupeContext.buildProspectIdentityKeys('https://linkedin.com/in/mario-rossi',{emails:['mario@example.it'],phones:['+39 333 123 4567']}).includes('linkedin:mario-rossi'));
assert.ok(dedupeContext.buildProspectIdentityKeys('https://site.example/mario',{emails:['mario@example.it'],phones:['+39 333 123 4567']}).includes('email:mario@example.it'));
assert.ok(dedupeContext.buildProspectIdentityKeys('https://site.example/mario',{emails:['mario@example.it'],phones:['+39 333 123 4567']}).includes('phone:393331234567'));
assert.ok(!dedupeContext.buildProspectIdentityKeys('https://site.example/studio',{emails:['info@example.it']}).some(key=>key.startsWith('email:')),'Generic office emails must not merge different people');
assert.ok(!dedupeContext.buildProspectIdentityKeys('https://site.example/studio',{phones:['02 1234 5678']}).some(key=>key.startsWith('phone:')),'Landline numbers must not merge different people');
assert.ok(searchHtml.includes('card.dataset.priorityScore=String(assessment.score||0)'));assert.ok(searchHtml.includes('card.dataset.priorityScore=String(assessment.score||0)'));
assert.ok(searchHtml.includes('sortedCards=[...list.querySelectorAll'));
assert.ok(searchHtml.includes('Prospect organizzati per priorità operativa'), 'Prospect list must be organized by operational priority');
assert.ok(searchHtml.includes("card.dataset.personPriority=assessment.individual?'1':'0'"));
assert.ok(searchHtml.includes("PERSONA IDENTIFICABILE · verifica ruolo e attualità"));
assert.ok(searchHtml.includes('person_confirmed:assessment.individual'));
assert.ok(searchHtml.includes('Number(b.person_confirmed)-Number(a.person_confirmed)'));
assert.ok(searchHtml.includes("{high:0,review:1,exclude:2}[a.dataset.queue]"),'Cards must be grouped by high, review, and exclude priority');
assert.ok(searchHtml.includes('duplicateEntry.daily.sources=duplicateEntry.sources'));
assert.ok(searchHtml.includes('duplicateEntry.daily.duplicate_count++'));
assert.ok(searchHtml.includes('dailyProspects.sort('));
assert.ok(searchHtml.includes('generated.find(entry=>entry.query===group.query)'));
assert.ok(searchHtml.includes('payload.queries_completed??groups.length'));
assert.ok(searchHtml.includes('Ricerche non completate:'));
assert.ok(searchHtml.includes('Ricerca parziale:'));
assert.ok(searchHtml.includes('duplicati consolidati'));
assert.ok(searchHtml.includes('punteggio_evidenze'));
assert.ok(archiveHtml.includes('const sameUrl=x.url&&canonicalUrl(safeHttpUrl(x.url))===canonicalUrl(url);'));
assert.ok(archiveHtml.includes('incomingIdentityKeys'));
assert.ok(archiveHtml.includes('existingKeys.includes(key)'));
assert.ok(archiveHtml.includes('meta.identity_keys=[...new Set'));
assert.ok(searchHtml.includes('identity_keys:identityKeys'));
assert.ok(archiveHtml.includes("cloud_id:typeof lead.cloud_id==='string'?lead.cloud_id:''"),'CRM index must expose cloud lead IDs for activity matching');
const cloudHtml=fs.readFileSync('nextway-cloud.js','utf8');
assert.ok(cloudHtml.includes("const readiness=leadSyncReadiness(x);if(readiness!=='ready'){deferred++;continue;}"),'Research results and unknown categories must remain local until a human assigns a valid CRM category');
assert.ok(cloudHtml.includes("const CRM_LEAD_CATEGORIES=['potential_partner','final_customer','wellness_professional']"),'Only explicit CRM categories may be synchronized');
assert.ok(cloudHtml.includes('requires_manual_qualification:true'),'Search-acquired prospects must retain a manual qualification gate after category selection');
assert.ok(cloudHtml.includes("x?.qualification==='Qualificato'")&&cloudHtml.includes('x.manual_review_confirmed!==true'),'A Qualified prospect must pass identity, score and explicit manual-review gates');
assert.ok(cloudHtml.includes("qualification:x.qualification==='Qualificato'?'Da approfondire'"),'Qualified records must first be written safely as Da approfondire');
assert.ok(cloudHtml.includes("if(needsManualReview){const {data:review,error:reviewError}=await c.rpc('nextway_confirm_lead_manual_review'"),'The manual-review RPC must perform the final qualification after the safe write');
assert.ok(cloudHtml.includes("da qualificare, non sincronizzati: '+deferred"),'Cloud sync summary must report unqualified records deferred from synchronization');
assert.ok(cloudHtml.includes('I risultati da qualificare restano locali e non vengono trasformati in Potenziali Partner.'),'The sync status must explain why unqualified research results are deferred');
assert.ok(cloudHtml.includes("function getLocalSearchArchiveIndex(userId,workspaceId='')"), 'Cloud bridge must read the authenticated user local archive index');
assert.ok(cloudHtml.includes('function addSearchLeadToLocalArchive(userId,record)'), 'Cloud bridge must persist a prospect from the search page');
assert.ok(archiveHtml.includes("x.category==='research_result'?'Completa classificazione':'Modifica Lead'"),'Research-only records must expose an explicit CRM classification action');
assert.ok(cloudHtml.includes("localStorage.setItem(key,JSON.stringify(rows))"), 'Search acquisition must persist to the same owner-scoped local archive key');
assert.ok(searchHtml.includes('getLocalSearchArchiveIndex(s.user.id,searchWorkspaceId)'), 'Search must inspect duplicates in the authenticated user archive');
assert.ok(searchHtml.includes('addSearchLeadToLocalArchive(s.user.id,'), 'Search acquisition must use the cross-page archive bridge');
assert.ok(searchHtml.includes('Apri Archivio Lead, premi “Completa classificazione”')&&searchHtml.includes('Sincronizza archivio locale'),'Search acquisition must guide the operator through manual CRM classification and synchronization');
assert.ok(!searchHtml.includes('NEXTWAY_LOCAL_ARCHIVE?.addFromSearch'), 'Search page must not call an archive function defined only in another page');
assert.ok(archiveHtml.includes("window.addEventListener('storage'"), 'An open archive tab must refresh when another tab adds a prospect');

assert.ok(cloudHtml.includes('async function getLeadActivitySummary(cloudIds)'),'Cloud API must expose a bounded CRM activity summary');
assert.ok(cloudHtml.includes('getLeadActivitySummary,addLeadActivity'),'CRM activity summary must be part of the public cloud API');
assert.ok(searchHtml.includes('getLeadActivitySummary(crmIds)'),'Prospect search must retrieve real CRM activities');
assert.ok(searchHtml.includes('last_contact_at:latestContact?.occurred_at||null'),'Agenda must distinguish the last recorded contact');
assert.ok(searchHtml.includes('next_followup_at:nextFollowup?.next_action_at||null'),'Agenda must show the next open follow-up');
assert.ok(searchHtml.includes('Nota/esito registrato: '),'Agenda must show recorded outcome notes without inventing a result');
assert.ok(searchHtml.includes('Prossimo follow-up: '),'Agenda must display the scheduled follow-up date');
assert.ok(archiveHtml.includes("['information_requested','Ha chiesto informazioni']"),'CRM activity form must classify information requests');
assert.ok(archiveHtml.includes("['interested','Ha manifestato interesse']"),'CRM activity form must classify interested responses');
assert.ok(archiveHtml.includes("['not_interested','Non interessato']"),'CRM activity form must classify negative responses');
assert.ok(archiveHtml.includes("['no_answer','Nessuna risposta']"),'CRM activity form must classify no-answer outcomes');
assert.ok(archiveHtml.includes("Esito NEXTWAY: '+outcomeLabel"),'CRM must persist the selected outcome with the activity without a schema migration');
assert.ok(archiveHtml.includes("outcomeLine.textContent='Esito: '+outcomeMatch[1]"),'CRM activity history must render the outcome as a distinct field');
assert.ok(searchHtml.includes('last_contact_outcome:outcomeMatch?.[1]||'),'Prospect agenda must read the last recorded contact outcome');
assert.ok(searchHtml.includes('Esito ultimo contatto: '),'Prospect agenda must display the latest response classification');
assert.ok(searchHtml.includes('getOpenLeadActivities(100)'),'Daily agenda must include all CRM open follow-ups');
assert.ok(searchHtml.includes('Follow-up aperti nel CRM · agenda generale'),'Daily agenda must show the CRM-wide follow-up queue');
assert.ok(searchHtml.includes('attività aperte · '),'Daily agenda must summarize overdue, due-today and future follow-ups');

assert.ok(searchHtml.includes('const duplicateCandidates=[...new Set(dedupeKeys.map(key=>seenProspects.get(key)).filter(Boolean))]'));
assert.ok(searchHtml.includes('duplicateCandidates.length===1?duplicateCandidates[0]:null'),'Multiple matching identity keys must not silently merge two distinct prospect records');
assert.ok(searchHtml.includes('if(ambiguousDuplicate)'),'Ambiguous duplicate matches must be exposed for manual review');
assert.ok(searchHtml.includes('if(ambiguousDuplicate)dedupeKeys.forEach(key=>seenProspects.set(key,null))'),'Conflicting identity keys must be quarantined from future automatic merges');
assert.ok(searchHtml.includes("else seenProspects.set('url:'+canonicalProspectUrl(url),prospectEntry)"),'An ambiguous prospect may only be indexed by its own canonical URL');
assert.ok(searchHtml.includes('dedupeKeys.forEach(key=>seenProspects.set(key,prospectEntry))'));
assert.ok(searchHtml.includes('const seenProspects=new Map()'));
const resultLoopStart=searchHtml.indexOf('rankedResults.forEach(item=>{');
const resultAssessment=searchHtml.indexOf('const assessment=item._assessment||assessSearchEvidence',resultLoopStart);
const resultPriority=searchHtml.indexOf('card.dataset.priorityScore=String(assessment.score||0)',resultLoopStart);
assert.ok(resultAssessment>=0&&resultPriority>resultAssessment,'Assessment must be initialized before result-card scoring');
assert.ok(searchHtml.includes('canonicalProspectUrl'));
assert.ok(searchHtml.includes('duplicate_count'));
assert.ok(searchHtml.includes('fonti_correlate'));
assert.ok(searchHtml.includes('risultati unici'));
assert.ok(searchHtml.includes('const refinedItalianQueries={'));
assert.ok(searchHtml.includes('const refinedEnglishQueries={'));
assert.ok(searchHtml.includes('const segmentGuidance={'));
assert.ok(searchHtml.includes('const segmentExclusions={'));
assert.ok(searchHtml.includes('query differenziate per fonte'));
assert.ok(searchHtml.includes('query+=segmentExclusions[segment]||\'\''));
assert.ok(searchHtml.includes('Non profilare dati sanitari'));
const strategyStart=searchHtml.indexOf('const refinedItalianQueries=');
const strategyEnd=searchHtml.indexOf('const enTerms=',strategyStart);
assert.ok(strategyStart>=0&&strategyEnd>strategyStart,'Segment-specific query strategy must be present');
const strategyContext={};
vm.runInNewContext(searchHtml.slice(strategyStart,strategyEnd)+';this.refinedItalianQueries=refinedItalianQueries;this.refinedEnglishQueries=refinedEnglishQueries;this.segmentGuidance=segmentGuidance;this.segmentExclusions=segmentExclusions;',strategyContext);
for(const segment of requiredSegments){
 assert.equal(strategyContext.refinedItalianQueries[segment]?.length,5,`Italian query plan must contain five queries for ${segment}`);
 assert.equal(strategyContext.refinedEnglishQueries[segment]?.length,5,`English query plan must contain five queries for ${segment}`);
 assert.ok(strategyContext.segmentGuidance[segment],`Missing segment guidance for ${segment}`);
 assert.ok(strategyContext.segmentExclusions[segment],`Missing segment exclusions for ${segment}`);
}
assert.ok(strategyContext.refinedItalianQueries.customers.every(([,q])=>/cerco|consigli|informazioni|vorrei|avete/i.test(q)),'Customer queries must use explicit voluntary interest signals');

assert.ok(searchHtml.includes('function assessCustomerIntent('));
const customerIntentStart=searchHtml.indexOf('function assessCustomerIntent(');
const customerIntentEnd=searchHtml.indexOf('function assessOpportunityIntent(',customerIntentStart);
assert.ok(customerIntentStart>=0&&customerIntentEnd>customerIntentStart,'Shared customer-intent helper must exist');
const customerIntentContext={};
vm.runInNewContext(searchHtml.slice(customerIntentStart,customerIntentEnd)+';this.assessCustomerIntent=assessCustomerIntent;',customerIntentContext);
const assessCustomerIntent=customerIntentContext.assessCustomerIntent;
assert.equal(assessCustomerIntent('Profilo personale','Non cerco un nutrizionista',''),false,'A denied customer request must not be classified as explicit interest');
assert.equal(assessCustomerIntent('Profilo personale','Non sono interessato al fitness, ma cerco un nutrizionista',''),true,'An unrelated denial must not suppress a customer request');
assert.equal(assessCustomerIntent('Profilo personale','Non cerco un nutrizionista, ma vorrei una consulenza',''),true,'A positive customer request in a separate clause must be retained');
assert.equal(assessCustomerIntent('Profilo personale','Benessere e stile di vita',''),false,'Generic wellness content is not customer intent');
assert.ok(searchHtml.includes('function assessOpportunityIntent('));
const opportunityStart=searchHtml.indexOf('function assessOpportunityIntent(');
const opportunityEnd=searchHtml.indexOf('function assessSearchEvidence(',opportunityStart);
assert.ok(opportunityStart>=0&&opportunityEnd>opportunityStart,'Explicit opportunity-intent helper must exist');
const opportunityContext={};
vm.runInNewContext(searchHtml.slice(opportunityStart,opportunityEnd)+';this.assessOpportunityIntent=assessOpportunityIntent;',opportunityContext);
const assessOpportunityIntent=opportunityContext.assessOpportunityIntent;
const seekingExtra=assessOpportunityIntent('Profilo personale','Cerco un lavoro extra part-time','');
assert.equal(seekingExtra.status,'side_income');
const availablePartTime=assessOpportunityIntent('Profilo personale','Disponibile a valutare un lavoro part-time','');
assert.equal(availablePartTime.status,'side_income','Explicit availability for part-time work must be recognized by the shared opportunity helper');
assert.equal(seekingExtra.source,'Descrizione del risultato');
const seekingBusiness=assessOpportunityIntent('Profilo personale','Vorrei avviare una mia attività','');
assert.equal(seekingBusiness.status,'business_seeking');
const seekingBusinessOpportunity=assessOpportunityIntent('Profilo personale','Cerco un’opportunità imprenditoriale da sviluppare in proprio','');
assert.equal(seekingBusinessOpportunity.status,'business_seeking');
const seekingExtraIncome=assessOpportunityIntent('Profilo personale','Vorrei arrotondare lo stipendio con un’opportunità di guadagno extra','');
assert.equal(seekingExtraIncome.status,'side_income');
const negatedExtra=assessOpportunityIntent('Profilo personale','Non cerco un lavoro extra','');
assert.equal(negatedExtra.status,'negated','An explicit denial must override matching opportunity words');
const negatedBusiness=assessOpportunityIntent('Profilo personale','Non voglio avviare una nuova attività','');
assert.equal(negatedBusiness.status,'negated','A denied business-seeking statement must not qualify');
const entrepreneurOnly=assessOpportunityIntent('Titolare d’impresa','Sono imprenditore e gestisco la mia azienda','');
assert.equal(entrepreneurOnly.status,'none','An entrepreneur role alone is not evidence of seeking a new business');
const unrelatedDenial=assessOpportunityIntent('Profilo personale','Non sono interessato al fitness, ma cerco un lavoro extra','');
assert.equal(unrelatedDenial.status,'side_income','An unrelated denial must not suppress an explicit side-income search');
const categorySpecificDenial=assessOpportunityIntent('Profilo personale','Non cerco un lavoro extra, ma vorrei avviare un’attività','');
assert.equal(categorySpecificDenial.status,'business_seeking','A side-income denial must not suppress a separate business-seeking declaration');
const deniedBusinessOnly=assessOpportunityIntent('Profilo personale','Non voglio avviare un’attività imprenditoriale','');
assert.equal(deniedBusinessOnly.status,'negated','A business-specific denial must still be respected');
const genericOpportunity=assessOpportunityIntent('Profilo personale','Opportunità, crescita e nuove sfide','');
assert.equal(genericOpportunity.status,'none','Generic opportunity language is not an explicit search declaration');

assert.ok(strategyContext.refinedItalianQueries.side_income.every(([,q])=>/cerco|valuto|disponibile/i.test(q)),'Side-income queries must require explicit public declarations');
assert.ok(strategyContext.refinedItalianQueries.business_seeking.every(([,q])=>/cerco|valuto|voglio|vorrei|sto cercando/i.test(q)),'Business-seeking queries must require explicit declarations');
assert.ok(strategyContext.refinedItalianQueries.new_networker.some(([,q])=>/iniziato|primi passi|sto imparando/i.test(q)),'Beginner networker queries must include explicit start signals');
assert.ok(strategyContext.refinedItalianQueries.exnetworker.some(([,q])=>/ex networker|ho lasciato|esperienza passata/i.test(q)),'Former networker queries must require prior experience signals');
assert.ok(strategyContext.segmentGuidance.customers.includes('non usare diagnosi'), 'Customer guidance must exclude diagnosis and health-data profiling');
assert.ok(strategyContext.segmentGuidance.side_income.includes('non inferire'));
assert.ok(searchHtml.includes("kind='unknown',segment='unclassified',confidence='bassa'"),"Segment classifier must default to unclassified until the selected segment has explicit evidence");
assert.ok(searchHtml.includes('function classifyProspectTarget('));
assert.ok(searchHtml.includes('Potenziale partner'));
assert.ok(searchHtml.includes('Potenziale cliente'));
assert.ok(searchHtml.includes('target_classification:targetAssessment'));
assert.ok(searchHtml.includes('targetSummary'));
const classifierStart=searchHtml.indexOf('function classifyProspectTarget(');
const classifierEnd=searchHtml.indexOf('function classifyNetworkerStage(',classifierStart);
const networkerHelperStart=searchHtml.indexOf('function assessNetworkerActivity(');
const classifierSource=searchHtml.slice(networkerHelperStart,classifierEnd);
const classifierContext={};
vm.runInNewContext(classifierSource+';this.classifyProspectTarget=classifyProspectTarget;',classifierContext);
const classify=classifierContext.classifyProspectTarget;
assert.equal(classify('Mario Rossi - Nutrizionista','Consulente nutrizionale','', 'customers').kind,'unknown','A professional role alone is not a customer-interest signal');
assert.equal(classify('Mario Rossi - Nutrizionista','Consulente nutrizionale','', 'wellness_pro').kind,'partner');
assert.equal(classify('Profilo personale','Cerco un nutrizionista per una consulenza','', 'customers').kind,'customer');
assert.equal(classify('Profilo personale','Network marketing nel settore wellness','', 'other_networker').segment,'unclassified','A wellness networker must not be misclassified into the other-sector segment');
assert.equal(classify('Profilo personale','Network marketing nel settore energia','', 'other_networker').segment,'unclassified','A generic industry mention is not proof of active networker status');
assert.equal(classify('Profilo personale','Sono un networker attivo e sviluppo la mia attività di network marketing nel settore energia','', 'other_networker').segment,'other_networker','An explicit active networker declaration in a non-wellness sector should match');
assert.equal(classify('Profilo personale','Sono un networker attivo nel settore wellness e sviluppo la mia attività','', 'wellness_networker').segment,'wellness_networker','An explicit active networker declaration in wellness should match');
assert.equal(classify('Profilo personale','Ho iniziato da poco la mia attività di network marketing','', 'new_networker').segment,'new_networker','A declared beginner networker should match the new-networker segment');
assert.equal(classify('Profilo personale','Network marketing nel settore wellness','', 'wellness_networker').segment,'unclassified','A generic wellness industry mention is not proof of active networker status');

assert.equal(classify('Profilo personale','Cerco un lavoro extra part-time','', 'side_income').segment,'side_income');
assert.equal(classify('Profilo personale','Vorrei arrotondare lo stipendio con un’opportunità di guadagno extra','', 'side_income').segment,'side_income','A clearly stated extra-income goal should qualify');
assert.equal(classify('Profilo personale','Disponibile a valutare un lavoro part-time','', 'side_income').segment,'side_income','Explicit availability for part-time work should qualify');
assert.equal(classify('Profilo personale','Non cerco un lavoro extra','', 'side_income').segment,'unclassified','A denied side-income declaration must not qualify the selected segment');
assert.equal(classify('Profilo personale','Non voglio avviare una nuova attività','', 'business_seeking').segment,'unclassified','A denied business-seeking declaration must not qualify the selected segment');
assert.equal(classify('Profilo personale','Non cerco un lavoro extra, ma vorrei avviare un’attività','', 'business_seeking').segment,'business_seeking','A denial in another category must not suppress a positive business declaration');
assert.equal(classify('Profilo personale','Sono titolare di un’impresa e gestisco il mio negozio','', 'side_income').segment,'unclassified','Being an entrepreneur does not imply seeking extra income');
assert.equal(classify('Profilo personale','Sono imprenditore e titolare di una società','', 'business_seeking').segment,'unclassified','An entrepreneur role does not imply seeking a new business');
assert.equal(classify('Profilo personale','Cerco un’opportunità imprenditoriale da sviluppare in proprio','', 'business_seeking').segment,'business_seeking','An explicit entrepreneurial opportunity search should qualify');
assert.equal(classify('Profilo personale','Vorrei avviare una mia attività','', 'business_seeking').segment,'business_seeking','A declared intention to start a business should qualify');
assert.equal(classify('Profilo personale','Opportunità, crescita e nuove sfide','', 'business_seeking').segment,'unclassified','Generic opportunity language must not imply business-seeking intent');
assert.equal(classify('Profilo personale','Cerco consigli per migliorare la mia alimentazione','', 'customers').kind,'customer');
assert.equal(classify('Profilo personale','Benessere e stile di vita','', 'customers').confidence,'bassa');
assert.equal(classify('Profilo personale','Benessere e stile di vita','', 'customers').kind,'unknown','Generic wellness content must not be classified as a potential customer');
assert.equal(classify('Profilo personale','Benessere e stile di vita','', 'customers').segment,'unclassified');
assert.equal(classify('Profilo personale','Cerco un nutrizionista per una consulenza','', 'customers').kind,'customer');
assert.equal(classify('Pagina personale','Contenuti generici','', 'customers').kind,'unknown');
assert.ok(searchHtml.includes('const linkedinPersonProfile='));
assert.ok(searchHtml.includes('const linkedinCompanyPage='));
assert.ok(searchHtml.includes('const organizationTitle='));
assert.ok(searchHtml.includes('const linkedinCompanyPage='));
assert.ok(searchHtml.includes('const organizationTitle='));
assert.ok(searchHtml.includes('socialProfile&&((personTitle&&!organizationEvidence)'));
assert.ok(searchHtml.includes('selfIdentification&&!directoryEvidence&&!organizationTitle&&!organizationEvidence'));
assert.ok(searchHtml.includes("entityType=individual?'Possibile profilo individuale'"));
assert.ok(searchHtml.includes('identityScore,relevanceScore,evidenceScore'));
assert.ok(searchHtml.includes('Pertinenza documentale:'));
assert.ok(searchHtml.includes('non dimostra interesse o idoneità commerciale'));
assert.ok(searchHtml.includes('non attribuire ruoli o interessi non documentati'));
// Compile the browser script without executing DOM/network actions.
const inlineScripts = [...searchHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
const messageScript = inlineScripts.find(source => source.includes('function createMessageDraftPanel('));
assert.ok(messageScript, 'Inline search script with message drafts must exist');
new vm.Script(messageScript, { filename: 'nextway-motore-ricerca.inline.js' });

assert.ok(searchHtml.includes('company_id:activeCompany?.id||null'));
assert.ok(searchHtml.includes(`company_id:activeCompany?.id||''`));
assert.ok(archiveHtml.includes(`partner_company_id:String(record.company_id||'zinzino')`));
assert.ok(archiveHtml.includes(`partner_company_name:String(record.company_name||'Zinzino')`));
assert.ok(archiveHtml.includes("'partner_company_id','partner_company_name'"));
assert.ok(archiveHtml.includes('<script src="/nextway-company-config.js"></script>'));
assert.ok(archiveHtml.includes('Prepara un messaggio per questo Lead'));
assert.ok(archiveHtml.includes('prospect_score:evidenceQuality.score'));
assert.ok(archiveHtml.includes('prospect_identity_score:evidenceQuality.identityScore'));
assert.ok(archiveHtml.includes('prospect_relevance_score:evidenceQuality.relevanceScore'));
assert.ok(archiveHtml.includes('prospect_evidence_score:evidenceQuality.evidenceScore'));
assert.ok(archiveHtml.includes('function getProspectQuality(x)'));
assert.ok(archiveHtml.includes('PUNTEGGIO DOCUMENTALE:'));
assert.ok(archiveHtml.includes('Qualità documentale della ricerca:'));
assert.ok(archiveHtml.includes('id="prospectQualityFilter"'));
assert.ok(archiveHtml.includes('id="entityTypeFilter"'));
assert.ok(archiveHtml.includes('value="prospect_quality"'));
assert.ok(archiveHtml.includes('Qualità ricerca più alta'));
assert.ok(archiveHtml.includes('Punteggio commerciale più alto'));
assert.ok(archiveHtml.includes('id="verifyHigh"'));
assert.ok(archiveHtml.includes('id="verifyMedium"'));
assert.ok(archiveHtml.includes('id="verifyLow"'));
assert.ok(archiveHtml.includes('id="verifyMissing"'));
assert.ok(archiveHtml.includes('function getVerificationPriority(x)'));
assert.ok(archiveHtml.includes('id="commercialQualificationFilter"'));
assert.ok(archiveHtml.includes('value="commercial_priority"'));
assert.ok(archiveHtml.includes('function getCommercialQualification(x)'));
assert.ok(archiveHtml.includes('function getCommercialPriority(x)'));
assert.ok(archiveHtml.includes('commercial_qualification:evidenceQuality.commercial_qualification'));
assert.ok(archiveHtml.includes('meta.commercial_qualification_history=history.slice(-10)'),'Repeated prospect research must preserve a bounded history of commercial assessments');
assert.ok(archiveHtml.includes('if(!meta.commercial_qualification)meta.commercial_qualification=incomingQuality.commercial_qualification'),'A duplicate search must not overwrite an existing commercial qualification blindly');
assert.ok(archiveHtml.includes('Azione suggerita: '));
assert.ok(archiveHtml.includes("'commercialQualificationFilter','prospectQualityFilter'"));
assert.ok(archiveHtml.includes("sort==='commercial_priority'"));
assert.ok(archiveHtml.includes('function normalizeProspectFieldEvidence(value)'));
assert.ok(archiveHtml.includes('field_provenance:normalizeProspectFieldEvidence(source.field_provenance||quality?.field_provenance)'));
assert.ok(archiveHtml.includes('function renderLeadFieldEvidence(lead)'));
assert.ok(archiveHtml.includes('renderLeadFieldEvidence(x)'));
assert.ok(archiveHtml.includes("mergedProfile.field_verification=Object.fromEntries"));
const fieldEvidenceStart=archiveHtml.indexOf('function normalizeProspectFieldEvidence(value)');
const fieldEvidenceEnd=archiveHtml.indexOf('function normalizeSearchProspectProfile(quality,title)',fieldEvidenceStart);
const fieldEvidenceContext={Date};
vm.runInNewContext(archiveHtml.slice(fieldEvidenceStart,fieldEvidenceEnd)+';this.normalizeProspectFieldEvidence=normalizeProspectFieldEvidence;',fieldEvidenceContext);
const persistedFieldEvidence=fieldEvidenceContext.normalizeProspectFieldEvidence({
 name:{status:'manually_verified',label:'Verificato manualmente',source_count:2,manual_verified:true,verified_at:'2026-12-20T10:00:00.000Z'},
 role:{status:'corroborated',label:'Corroborato',source_count:2,manual_verified:false},
 organization:{status:'invalid',manual_verified:true},
 location:{status:'declared',label:'Dichiarato',source_count:1}
});
assert.equal(persistedFieldEvidence.name.status,'manually_verified');
assert.equal(persistedFieldEvidence.name.verified_at,'2026-12-20T10:00:00.000Z');
assert.equal(persistedFieldEvidence.role.status,'corroborated');
assert.equal(persistedFieldEvidence.organization,undefined);
assert.equal(persistedFieldEvidence.location.status,'declared');

const verificationStart=archiveHtml.indexOf('function getVerificationPriority(x)');
const verificationEnd=archiveHtml.indexOf('function getLeadPublicContacts(lead)',verificationStart);
const verificationContext={getProspectQuality:lead=>lead.evidence_quality||null};
vm.runInNewContext(archiveHtml.slice(verificationStart,verificationEnd)+';this.getVerificationPriority=getVerificationPriority;',verificationContext);
const verificationLead=(score,entityType='Possibile profilo individuale')=>({evidence_quality:{score,entityType}});
assert.equal(verificationContext.getVerificationPriority(verificationLead(95)),'high');
assert.equal(verificationContext.getVerificationPriority(verificationLead(65)),'medium');
assert.equal(verificationContext.getVerificationPriority(verificationLead(25)),'low');
assert.equal(verificationContext.getVerificationPriority(verificationLead(95,'Azienda o organizzazione')),'low');
assert.equal(verificationContext.getVerificationPriority({}),'missing');

const commercialStart=archiveHtml.indexOf('function getCommercialQualification(x)');
const commercialEnd=archiveHtml.indexOf('function getVerificationPriority(x)',commercialStart);
const commercialContext={readProspectMetadata:()=>({}),getLeadPublicContacts:()=>({emails:[],phones:['+39 333 123 4567'],whatsapp:[],socials:[]})};
vm.runInNewContext(archiveHtml.slice(commercialStart,commercialEnd)+';this.getCommercialQualification=getCommercialQualification;this.getCommercialPriority=getCommercialPriority;',commercialContext);
const qualificationLead=status=>({evidence_quality:{commercial_qualification:{status,action:'Verificare il profilo',reasons:['Evidenza pubblica'],direct_contact_count:1}}});
assert.equal(commercialContext.getCommercialQualification(qualificationLead('Prospect molto pertinente')).status,'Prospect molto pertinente');
assert.equal(commercialContext.getCommercialPriority(qualificationLead('Prospect con recapiti utilizzabili')),0);
assert.equal(commercialContext.getCommercialPriority(qualificationLead('Prospect molto pertinente')),1);
assert.equal(commercialContext.getCommercialPriority(qualificationLead('Prospect interessante · da verificare')),2);
assert.equal(commercialContext.getCommercialPriority(qualificationLead('Da approfondire')),3);
assert.equal(commercialContext.getCommercialPriority(qualificationLead('Non adatto · da scartare')),4);
assert.equal(commercialContext.getCommercialPriority({}),5);

const strongEvidenceWeakCommercial={evidence_quality:{score:95,entityType:'Possibile profilo individuale',commercial_qualification:{status:'Da approfondire'}}};
const weakEvidenceStrongCommercial={evidence_quality:{score:25,entityType:'Identità individuale non confermata',commercial_qualification:{status:'Prospect con recapiti utilizzabili'}}};
assert.equal(verificationContext.getVerificationPriority(strongEvidenceWeakCommercial),'high');
assert.equal(commercialContext.getCommercialPriority(strongEvidenceWeakCommercial),3);
assert.equal(verificationContext.getVerificationPriority(weakEvidenceStrongCommercial),'low');
assert.equal(commercialContext.getCommercialPriority(weakEvidenceStrongCommercial),0);


assert.ok(archiveHtml.includes("const PROSPECT_META_MARKER='[NEXTWAY_PROSPECT_METADATA_V1]'"));
assert.ok(archiveHtml.includes('function readProspectMetadata(lead)'));
assert.ok(archiveHtml.includes('function writeProspectMetadata(lead,metadata)'));
assert.ok(archiveHtml.includes('function mergeLeadSourceRecords(existing,incoming)'));
assert.ok(archiveHtml.includes('function renderLeadSources(lead)'));
assert.ok(archiveHtml.includes('Fonti correlate e prove raccolte'));
assert.ok(archiveHtml.includes('const sourcePanel=renderLeadSources(x)'));
assert.ok(archiveHtml.includes('const metadata=readProspectMetadata(existing)'));
assert.ok(archiveHtml.includes("key==='notes'?visibleLeadNotes(lead)"));
assert.ok(archiveHtml.includes("k==='fonti_correlate'?JSON.stringify(meta.sources||[])"));
assert.ok(archiveHtml.includes('record?.sources||[]'));
assert.ok(archiveHtml.includes('meta.public_contacts'));
const metadataStart=archiveHtml.indexOf("const PROSPECT_META_MARKER=");
const metadataEnd=archiveHtml.indexOf('window.NEXTWAY_LOCAL_ARCHIVE=',metadataStart);
const metadataContext={URL,safeHttpUrl:value=>{try{const u=new URL(String(value||''));return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.href:''}catch{return ''}}};
const fieldNormalizerStart=archiveHtml.indexOf('function normalizeProspectFieldEvidence(value)');
const fieldNormalizerEnd=archiveHtml.indexOf('function normalizeSearchProspectProfile(quality,title)',fieldNormalizerStart);
assert.ok(fieldNormalizerStart>=0&&fieldNormalizerEnd>fieldNormalizerStart,'Lead archive field normalizer must be available');
vm.runInNewContext(archiveHtml.slice(fieldNormalizerStart,fieldNormalizerEnd)+';this.normalizeProspectFieldEvidence=normalizeProspectFieldEvidence;',metadataContext);
vm.runInNewContext(archiveHtml.slice(metadataStart,metadataEnd)+';this.readProspectMetadata=readProspectMetadata;this.writeProspectMetadata=writeProspectMetadata;this.mergeLeadSourceRecords=mergeLeadSourceRecords;this.mergeSearchProspectDuplicate=mergeSearchProspectDuplicate;this.visibleLeadNotes=visibleLeadNotes;',metadataContext);
const metadataLead={notes:'Nota umana'};
metadataContext.writeProspectMetadata(metadataLead,{sources:[{url:'https://www.example.com/profilo/?utm_source=test',title:'Profilo',evidence:'Prova'}],public_contacts:{emails:['info@example.com']}});
assert.equal(metadataContext.visibleLeadNotes(metadataLead),'Nota umana');
assert.equal(metadataContext.readProspectMetadata(metadataLead).sources.length,1);
const mergedSources=metadataContext.mergeLeadSourceRecords(metadataContext.readProspectMetadata(metadataLead).sources,[{url:'https://example.com/profilo',snippet:'Seconda acquisizione',public_contacts:{phones:['+390212345678']}}]);
assert.equal(mergedSources.length,1,'Canonical source URLs must merge');
assert.equal(mergedSources[0].snippet,'Seconda acquisizione');
assert.deepEqual([...mergedSources[0].public_contacts.phones],['+390212345678']);

const duplicateProfileLead={name:'Mario Rossi',profession:'Nutrizionista',company_brand:'',location:'Milano',notes:'Nota manuale'};
const duplicateProfileMeta={prospect_profile:{name:'Mario Rossi',profession:'Nutrizionista',company_brand:'',location:'Milano',name_source:'Dichiarazione testuale nella fonte'},identity_keys:['linkedin:mario-rossi'],sources:[{url:'https://example.com/mario',title:'Mario Rossi',evidence:'Prima fonte'}],public_contacts:{emails:['mario@example.com'],phones:[],whatsapp:[],socials:[]}};
const duplicateProfileRecord={evidence_quality:{prospect_profile:{name:'Mario Rossi',name_source:'Dichiarazione testuale nella fonte',identity_status:'Possibile profilo individuale · nominativo estratto, da confermare',profession:'Biologo nutrizionista',company_brand:'Studio Alfa',location:'Roma',segment:'wellness_pro',confidence:'alta',priority:'Alta · verifica prioritaria'},commercial_qualification:{status:'Da approfondire',action:'Verificare ruolo'}}};
const duplicateProfileResult=metadataContext.mergeSearchProspectDuplicate(duplicateProfileLead,duplicateProfileMeta,duplicateProfileRecord,['email:mario@example.com']);
assert.equal(duplicateProfileResult.lead.name,'Mario Rossi','A confirmed existing prospect name must remain stable');
assert.equal(duplicateProfileResult.lead.profession,'Biologo nutrizionista','A source-managed profession may be enriched by newer evidence');
assert.equal(duplicateProfileResult.lead.company_brand,'Studio Alfa','Missing organization data must be filled');
assert.equal(duplicateProfileResult.lead.location,'Roma','A source-managed location may be updated');
assert.deepEqual([...duplicateProfileResult.meta.identity_keys].sort(),['email:mario@example.com','linkedin:mario-rossi']);
assert.equal(duplicateProfileResult.meta.commercial_qualification.status,'Da approfondire');
assert.equal(duplicateProfileResult.meta.commercial_qualification_history.length,1);
const manuallyEditedLead={name:'Mario Rossi',profession:'Coach indipendente',company_brand:'Studio Manuale',location:'Torino',notes:'Nota personale'};
const manuallyEditedMeta={prospect_profile:{name:'Mario Rossi',name_source:'Dichiarazione testuale nella fonte',profession:'Nutrizionista',company_brand:'Studio Alfa',location:'Milano'}};
metadataContext.mergeSearchProspectDuplicate(manuallyEditedLead,manuallyEditedMeta,duplicateProfileRecord,['linkedin:mario-rossi']);
assert.equal(manuallyEditedLead.profession,'Coach indipendente','Manual profession edits must never be overwritten by a later search');
assert.equal(manuallyEditedLead.company_brand,'Studio Manuale','Manual organization edits must never be overwritten');
assert.equal(manuallyEditedLead.location,'Torino','Manual location edits must never be overwritten');
const unconfirmedDuplicate={name:'Studio Beta',profession:'',company_brand:'',location:'',notes:''};
const unconfirmedMeta={prospect_profile:{name:'Studio Beta',name_source:'Titolo della pagina',profession:'',organization:'',location:''}};
metadataContext.mergeSearchProspectDuplicate(unconfirmedDuplicate,unconfirmedMeta,{evidence_quality:{prospect_profile:{name:'Luca Bianchi',name_source:'Nome citato nella pagina · non attribuito a un prospect individuale',identity_status:'Identità individuale non confermata',profession:'',organization:'',location:''}}},[]);
assert.equal(unconfirmedDuplicate.name,'Studio Beta','Un unconfirmed individual identity must not replace an existing CRM name');

const titleFallbackDuplicate={name:'Studio Beta',profession:'',company_brand:'',location:'',notes:''};
const titleFallbackMeta={prospect_profile:{name:'Studio Beta',profession:'',company_brand:'',location:''}};
metadataContext.mergeSearchProspectDuplicate(titleFallbackDuplicate,titleFallbackMeta,{evidence_quality:{prospect_profile:{name:'Luca Bianchi - Nutrizionista',name_source:'Nominativo non rilevato',identity_status:'Possibile profilo individuale · nominativo non estratto',profession:'Nutrizionista',organization:'',location:''}}},[]);
assert.equal(titleFallbackDuplicate.name,'Studio Beta','A page-title fallback must not overwrite a CRM prospect name when no individual name was extracted');
assert.ok(archiveHtml.includes('/nominativo non rilevato|non attribuito/i'),'Duplicate name enrichment must reject generic or unattributed name sources');

assert.ok(archiveHtml.includes('prospect_profile:evidenceQuality.prospect_profile'),'New Leads must retain source-managed profile values for safe future enrichment');
assert.ok(archiveHtml.includes('function mergeSearchProspectDuplicate('));

const crmReview2026Start=archiveHtml.indexOf('function getProspectReviewProfile(');
const crmReview2026End=archiveHtml.indexOf('function renderLeadProspectAssessment(',crmReview2026Start);
assert.ok(crmReview2026Start>=0&&crmReview2026End>crmReview2026Start,'Prospect review profile helper must be present and independently testable');
vm.runInNewContext(archiveHtml.slice(crmReview2026Start,crmReview2026End)+';this.getProspectReviewProfile=getProspectReviewProfile;',metadataContext);
const crmReview2026Lead={notes:''};
metadataContext.writeProspectMetadata(crmReview2026Lead,{prospect_profile:{identity_status:'Identità individuale non confermata',entity_type:'Azienda o organizzazione',name_candidate:'Paolo Bianchi',name_source:'Nome citato nella pagina · non attribuito a un prospect individuale',segment:'side_income',confidence:'media',priority:'Da approfondire',priority_reason:'Nessuna dichiarazione esplicita di ricerca lavoro extra.'},target_classification:{segment:'side_income',role:'Interesse lavoro extra'},sources:[{url:'https://example.com/profilo',title:'Pagina pubblica'}]});
const crmReview2026Profile=metadataContext.getProspectReviewProfile(crmReview2026Lead);
assert.equal(crmReview2026Profile.identity_status,'Identità individuale non confermata');
assert.equal(crmReview2026Profile.segment_label,'Interesse esplicito per lavoro extra');
assert.equal(crmReview2026Profile.name_candidate,'Paolo Bianchi');
assert.equal(crmReview2026Profile.source_count,1);
assert.equal(crmReview2026Profile.priority,'Da approfondire');
assert.ok(archiveHtml.includes('function renderLeadProspectAssessment(lead)'),'CRM must render a dedicated prospect review panel');
assert.ok(archiveHtml.includes('const prospectAssessmentPanel=renderLeadProspectAssessment(x)'),'Prospect review panel must be attached to each Lead card');
assert.ok(archiveHtml.includes('Nome citato nella fonte, non attribuito al prospect:'),'Un unconfirmed name candidate must be labelled as not attributed');
assert.ok(archiveHtml.includes('target_classification:evidenceQuality.target_classification'),'New Leads must retain target classification');
assert.ok(archiveHtml.includes('meta.target_classification=incomingQuality.target_classification'),'Duplicate enrichment must refresh target classification');


assert.ok(searchHtml.includes('source_evidence:[{url,title:item.title||\'\',snippet:'));
assert.ok(searchHtml.includes('duplicateEntry.daily.source_evidence.push(sourceRecord)'));
assert.ok(searchHtml.includes('sources:dailyEntry.source_evidence'));
assert.ok(searchHtml.includes('public_contacts:{emails:dailyEntry.emails,phones:dailyEntry.phones,whatsapp:dailyEntry.whatsapp,socials:dailyEntry.socials}'));
assert.ok(archiveHtml.includes('function getLeadPublicContacts(lead)'));
assert.ok(archiveHtml.includes('function renderLeadPublicContacts(lead)'));
assert.ok(archiveHtml.includes('const publicContactsPanel=renderLeadPublicContacts(x)'));
assert.ok(archiveHtml.includes('Email pubblicata'));
assert.ok(archiveHtml.includes('Telefono pubblicato'));
assert.ok(archiveHtml.includes('Link WhatsApp pubblicato'));
assert.ok(archiveHtml.includes('Profilo social pubblicato'));
assert.ok(archiveHtml.includes('mailto:'));
assert.ok(archiveHtml.includes('tel:'));
assert.ok(archiveHtml.includes('Apri WhatsApp'));
assert.ok(archiveHtml.includes('La titolarità e l’attualità dei recapiti non sono verificate'));

assert.ok(archiveHtml.includes("score>=80&&type==='Possibile profilo individuale'"));
assert.ok(archiveHtml.includes("score>=50&&['Possibile profilo individuale','Identità individuale non confermata'].includes(type)"));
assert.ok(archiveHtml.includes("el('showVerifyHigh').addEventListener('click'"));
assert.ok(archiveHtml.includes("'prospectQualityFilter','entityTypeFilter'"));
assert.ok(archiveHtml.includes('Riepilogo di tutti i Lead attivi'));
assert.ok(archiveHtml.includes('non misura interesse, intenzione d’acquisto o disponibilità a collaborare'));

assert.ok(archiveHtml.includes("qualityFilter==='high'"));
assert.ok(archiveHtml.includes("qualityFilter==='medium'"));
assert.ok(archiveHtml.includes('entityFilter'));
assert.ok(archiveHtml.includes("'prospect_score','prospect_identity_score','prospect_relevance_score','prospect_evidence_score'"));
assert.ok(archiveHtml.includes('Sito da proporre (facoltativo)'));
assert.ok(archiveHtml.includes('BOZZA DA INVIARE MANUALMENTE'));
assert.ok(archiveHtml.includes('Nessun link aggiunto'));
assert.ok(archiveHtml.includes('const personalization=profession'));
assert.ok(archiveHtml.includes('const evidenceExcerpt='));
assert.ok(archiveHtml.includes('non dedurre qualifiche o interessi'));
assert.ok(archiveHtml.includes('websites.generalWellnessWebsite'));
assert.ok(archiveHtml.includes('websites.zinzinoReplicaWebsite'));
const archiveScripts = [...archiveHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
const crmScript = archiveScripts.find(source => source.includes('Prepara un messaggio per questo Lead'));
assert.ok(crmScript, 'CRM inline script with message drafts must exist');
new vm.Script(crmScript, { filename: 'nextway-ai.inline.js' });


const docs = fs.readFileSync('docs/companies/zinzino/README.md', 'utf8');
assert.ok(docs.includes('Piano compensi'));
assert.ok(docs.includes('Non inventare prezzi'));
assert.ok(docs.includes('Misura Test Benessere'));
assert.ok(docs.includes('Sito replica personale Zinzino'));

assert.ok(searchHtml.includes('function qualifyCommercialProspect('));
assert.ok(searchHtml.includes('Qualificazione commerciale: '));
assert.ok(searchHtml.includes('Azione suggerita: '));
assert.ok(searchHtml.includes('qualification_status:qualification.status'));
assert.ok(searchHtml.includes('commercial_qualification:{...qualification,commercial_fit:commercialFit}'), 'Commercial qualification and fit must be retained together in the prospect assessment');
assert.ok(searchHtml.includes("'Azione suggerita: '+qualification.action"));
assert.ok(searchHtml.includes('qualificazione_commerciale'));
const qualificationStart=searchHtml.indexOf('function qualifyCommercialProspect(');
const qualificationEnd=searchHtml.indexOf('function buildProspectProfile(',qualificationStart);
assert.ok(qualificationStart>=0&&qualificationEnd>qualificationStart,'Commercial qualification helper must be present');
const qualificationContext={URL,safeUrl:value=>String(value||''),assessCustomerIntent,assessOpportunityIntent};
vm.runInNewContext(searchHtml.slice(qualificationStart,qualificationEnd)+';this.qualifyCommercialProspect=qualifyCommercialProspect;',qualificationContext);
const qualify=qualificationContext.qualifyCommercialProspect;
const personAssessment={individual:true,score:82,entityType:'Possibile profilo individuale'};
const partnerTarget={kind:'partner',confidence:'media',reason:'Ruolo professionale dichiarato',segment:'wellness_pro'};
const profile={name:'Mario Rossi'};
const direct=qualify('Mario Rossi - Nutrizionista','Sono nutrizionista','Sono nutrizionista presso Studio Alfa','https://example.org/mario',{emails:['mario@example.org'],phones:[],whatsapp:[],socials:[]},personAssessment,partnerTarget,profile);
assert.equal(direct.status,'Profilo professionale con recapito pubblico · interesse non dichiarato');
assert.equal(direct.explicit_interest,false);
assert.ok(direct.action.length>20);
assert.ok(direct.reasons.some(reason=>reason.includes('recapito')));
const highlyRelevant=qualify('Mario Rossi - Nutrizionista','Sono nutrizionista','Consulenze nutrizionali','https://example.org/mario',{emails:[],phones:[],whatsapp:[],socials:[]},{...personAssessment,score:78},partnerTarget,profile);
assert.equal(highlyRelevant.status,'Profilo professionale coerente · interesse non dichiarato');
assert.equal(highlyRelevant.explicit_interest,false);
const interesting=qualify('Mario Rossi - Professionista','Profilo professionale','Esperienza professionale documentata','https://example.org/mario',{emails:[],phones:[],whatsapp:[],socials:[]},{individual:true,score:55,entityType:'Possibile profilo individuale'},{kind:'unknown',confidence:'bassa',reason:'Segmento da confermare'},profile);
assert.equal(interesting.status,'Persona identificabile · segmento da confermare');
const deepen=qualify('Profilo personale','Contenuti generici','Informazioni insufficienti','https://example.org/profilo',{emails:[],phones:[],whatsapp:[],socials:[]},{individual:false,score:25,entityType:'Identità individuale non confermata'},{kind:'unknown',confidence:'bassa',reason:'Nessun segnale diretto'},profile);
assert.equal(deepen.status,'Da approfondire · identità non confermata');
const discard=qualify('Elenco professionisti','Directory nutrizionisti','Elenco di professionisti','https://example.org/directory',{emails:['info@example.org'],phones:[],whatsapp:[],socials:[]},{individual:false,score:10,entityType:'Directory / articolo / annuncio'},{kind:'unknown',confidence:'bassa',reason:'Directory'},profile);
assert.equal(discard.status,'Non adatto · da scartare');
assert.ok([direct,highlyRelevant,interesting,deepen,discard].every(result=>result.action&&result.reasons.length));


assert.ok(searchHtml.includes('function assessCommercialFit('));
assert.ok(searchHtml.includes('commercial_fit_score:commercialFit.commercial_fit_score'));
assert.ok(searchHtml.includes('priority_score:priorityScore'));
assert.ok(searchHtml.includes('function assessSourceQuality('));
assert.ok(searchHtml.includes("Agenda commerciale · priorità operative"));
assert.ok(searchHtml.includes("Copia messaggio"));
assert.ok(searchHtml.includes("Verifica fonte"));
assert.ok(searchHtml.includes("dailyProspects.slice(0,15)"));
assert.ok(searchHtml.includes("Number(b.commercial_fit?.priority_score)||0"), "Commercial agenda must sort prospects by calculated priority score");

assert.ok(searchHtml.includes('source_quality_score=sourceQuality.quality_score'));
assert.ok(searchHtml.includes('sourceQuality.quality_score>duplicateEntry.daily.source_quality.quality_score'));
assert.ok(searchHtml.includes('affidabilita_fonte'));
assert.ok(archiveHtml.includes('x?.evidence_quality?.commercial_qualification||meta.commercial_qualification'), 'CRM archive must retain and read commercial qualification metadata');
const sourceStart=searchHtml.indexOf('function assessSourceQuality(');
const sourceEnd=searchHtml.indexOf('function buildProspectProfile(',sourceStart);
const sourceContext={Date,URL};
new Function('ctx',searchHtml.slice(sourceStart,sourceEnd)+';ctx.fn=assessSourceQuality')(sourceContext);
const assessSource=sourceContext.fn;
const recentSource=assessSource({published_at:'2026-11-01'},'https://www.iss.it/test','');
assert.equal(recentSource.source_type,'Istituzione o registro professionale');
assert.equal(recentSource.freshness_label,'Recente · entro 6 mesi');
const oldSource=assessSource({published_at:'2022-01-01'},'https://example.com/test','');
assert.equal(oldSource.freshness_label,'Datato · oltre 2 anni');
assert.ok(oldSource.quality_score<recentSource.quality_score);
const socialSource=assessSource({},'https://www.instagram.com/profilo','');
assert.equal(socialSource.source_type,'Social network');
assert.equal(socialSource.freshness_score,50);

assert.ok(searchHtml.includes('segmentScore*.55+score*.30+documentaryScore*.15'));
assert.ok(searchHtml.includes('b.dataset.segmentPriority'));
assert.ok(searchHtml.includes('coerenza_segmento'));
assert.ok(searchHtml.includes('priorita_segmento'));
assert.ok(searchHtml.includes("fitTitle.textContent='Valore commerciale · '+commercialFit.prospect_type"));
assert.ok(searchHtml.includes('punteggio_pertinenza_commerciale'));
assert.ok(searchHtml.includes('commercial_fit:commercialFit'), 'Prospect assessment must retain its computed commercial fit');
const fitStart=searchHtml.indexOf('function assessCommercialFit(');
const fitEnd=searchHtml.indexOf('function buildProspectProfile(',fitStart);
assert.ok(fitStart>=0&&fitEnd>fitStart,'Commercial fit helper must be present');
const customerHelperStart=searchHtml.indexOf('function assessCustomerIntent(');
const opportunityHelperStart=searchHtml.indexOf('function assessOpportunityIntent(');
const opportunityHelperEnd=searchHtml.indexOf('function assessSearchEvidence(',customerHelperStart);
assert.ok(customerHelperStart>=0&&opportunityHelperStart>customerHelperStart&&opportunityHelperEnd>opportunityHelperStart,'Customer and opportunity intent helpers must be available to commercial qualification tests');
const fitContext={};
vm.runInNewContext(searchHtml.slice(customerHelperStart,opportunityHelperEnd)+searchHtml.slice(fitStart,fitEnd)+';this.assessCommercialFit=assessCommercialFit;',fitContext);
const assessFit=fitContext.assessCommercialFit;
const customerFit=assessFit('Profilo personale','Cerco un nutrizionista per una consulenza','', 'customers',{kind:'customer',segment:'customers',confidence:'media'}, {score:70},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(customerFit.prospect_type,'cliente');
assert.equal(customerFit.signal_strength,'forte');
assert.equal(customerFit.explicit_intent,'dichiarato');
assert.equal(customerFit.priority_tier,'Alta pertinenza');
assert.equal(customerFit.segment_match,true);
assert.ok(customerFit.commercial_fit_score>customerFit.documentary_score);
const professionalFit=assessFit('Mario Rossi - Nutrizionista','Sono nutrizionista','Consulenze nutrizionali','wellness_pro',{kind:'partner',segment:'wellness_pro',confidence:'media'}, {individual:true,score:85,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(professionalFit.prospect_type,'profilo professionale');
assert.equal(professionalFit.signal_strength,'debole');
assert.equal(professionalFit.explicit_intent,'non dichiarato');
assert.equal(professionalFit.segment_match,true);
assert.equal(professionalFit.priority_score,0,'A professional profile without explicit commercial intent must receive no commercial priority');
assert.equal(professionalFit.priority_tier,'Bassa pertinenza');
assert.equal(professionalFit.commercial_outcome,'generic_result');
assert.equal(professionalFit.commercial_outcome_label,'Risultato pertinente · interesse non dichiarato');
assert.ok(professionalFit.suggested_next_step.includes('Approfondire la fonte'));
const opportunityFit=assessFit('Profilo personale','Cerco un lavoro extra part-time','', 'side_income',{kind:'partner',segment:'side_income',confidence:'media'}, {individual:true,score:45,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(opportunityFit.signal_strength,'forte');
assert.equal(opportunityFit.explicit_intent,'dichiarato');
assert.equal(opportunityFit.commercial_outcome,'partner_potential','An explicit extra-income declaration must remain a commercial partner prospect');
const businessOpportunityFit=assessFit('Profilo personale','Cerco un progetto imprenditoriale da sviluppare in proprio','', 'business_seeking',{kind:'partner',segment:'business_seeking',confidence:'media'}, {individual:true,score:45,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(businessOpportunityFit.explicit_intent,'dichiarato');
assert.equal(businessOpportunityFit.commercial_outcome,'partner_potential','An explicit business-seeking declaration must qualify as partner potential');
const genericOpportunityFit=assessFit('Profilo personale','Cerco un’opportunità interessante','', 'business_seeking',{kind:'partner',segment:'business_seeking',confidence:'media'}, {score:45},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(genericOpportunityFit.explicit_intent,'non dichiarato','Generic opportunity language must not be treated as explicit business intent');
assert.notEqual(genericOpportunityFit.commercial_outcome,'partner_potential');
const genericFit=assessFit('Profilo personale','Benessere e stile di vita','', 'customers',{kind:'unknown',segment:'unclassified',confidence:'bassa'}, {score:25},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(genericFit.prospect_type,'da qualificare');
assert.equal(genericFit.commercial_fit_score,0);
assert.equal(genericFit.priority_score,0);
assert.equal(genericFit.priority_tier,'Bassa pertinenza');
assert.equal(genericFit.commercial_outcome,'insufficient_evidence');
const genericProfessionalFit=assessFit('Mario Rossi - Nutrizionista','Sono nutrizionista','Consulenze nutrizionali','wellness_pro',{kind:'partner',segment:'wellness_pro',confidence:'media'},{individual:true,score:85,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(genericProfessionalFit.commercial_outcome,'generic_result','A professional role alone must never qualify a partner');
const recruitingPartnerFit=assessFit('Profilo personale','Cerco collaboratori per il mio team','', 'wellness_networker',{kind:'partner',segment:'wellness_networker',confidence:'alta'},{individual:true,score:70,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(recruitingPartnerFit.explicit_intent,'non dichiarato','A person recruiting collaborators is not necessarily seeking a new opportunity');
assert.notEqual(recruitingPartnerFit.commercial_outcome,'partner_potential','Recruiting collaborators must not be mistaken for seeking a partnership');
const explicitPartnerFit=assessFit('Profilo personale','Cerco una collaborazione professionale','', 'wellness_networker',{kind:'partner',segment:'wellness_networker',confidence:'alta'},{individual:true,score:70,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(explicitPartnerFit.commercial_outcome,'partner_potential');
const deniedSideIncomeFit=assessFit('Profilo personale','Non cerco un lavoro extra part-time','', 'side_income',{kind:'partner',segment:'side_income',confidence:'media'},{individual:true,score:45,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(deniedSideIncomeFit.explicit_intent,'non dichiarato','A negative statement must override side-income keywords');
assert.notEqual(deniedSideIncomeFit.commercial_outcome,'partner_potential');
const deniedBusinessFit=assessFit('Profilo personale','Non sto cercando un progetto imprenditoriale','', 'business_seeking',{kind:'partner',segment:'business_seeking',confidence:'media'},{individual:true,score:45,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(deniedBusinessFit.explicit_intent,'non dichiarato','A negative statement must override business-seeking keywords');
assert.notEqual(deniedBusinessFit.commercial_outcome,'partner_potential');
const mixedIntentFit=assessFit('Profilo personale','Non cerco un lavoro extra, ma vorrei avviare un’attività','', 'business_seeking',{kind:'partner',segment:'business_seeking',confidence:'media'},{individual:true,score:45,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(mixedIntentFit.explicit_intent,'dichiarato','A denial in one opportunity category must not suppress a positive declaration in another category');
assert.equal(mixedIntentFit.commercial_outcome,'partner_potential');
const deniedCollaborationFit=assessFit('Profilo personale','Non cerco collaborazioni professionali','', 'wellness_networker',{kind:'partner',segment:'wellness_networker',confidence:'media'},{individual:true,score:45,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(deniedCollaborationFit.explicit_intent,'non dichiarato','A category-specific collaboration denial must not qualify as partner intent');
assert.notEqual(deniedCollaborationFit.commercial_outcome,'partner_potential');
const explicitCustomerFit=assessFit('Profilo personale','Cerco un nutrizionista per una consulenza','', 'customers',{kind:'customer',segment:'customers',confidence:'media'},{individual:true,score:70,entityType:'Possibile profilo individuale'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(explicitCustomerFit.commercial_outcome,'customer_potential');
const organizationFit=assessFit('Studio Alfa','Studio professionale wellness','', 'wellness_pro',{kind:'partner',segment:'wellness_pro',confidence:'alta'},{individual:false,score:80,entityType:'Azienda o organizzazione'},{emails:[],phones:[],whatsapp:[],socials:[]});
assert.equal(organizationFit.commercial_outcome,'not_suitable');
assert.ok(archiveHtml.includes("'research_result'"));
assert.ok(archiveHtml.includes('Risultato da qualificare'));
assert.ok(archiveHtml.includes('commercial_fit:value.commercial_fit'));

const crmTransfer2026HelperStart=archiveHtml.indexOf('function normalizeProspectFieldEvidence(');
const crmTransfer2026HelperEnd=archiveHtml.indexOf('function getCommercialQualification(',crmTransfer2026HelperStart);
assert.ok(crmTransfer2026HelperStart>=0&&crmTransfer2026HelperEnd>crmTransfer2026HelperStart,'Search-to-CRM prospect profile normalizer must exist');
const crmTransfer2026ProfileContext={};
vm.runInNewContext(archiveHtml.slice(crmTransfer2026HelperStart,crmTransfer2026HelperEnd)+';this.normalizeProspectFieldEvidence=normalizeProspectFieldEvidence;this.normalizeSearchProspectProfile=normalizeSearchProspectProfile;',crmTransfer2026ProfileContext);
const crmTransfer2026Normalize=crmTransfer2026ProfileContext.normalizeSearchProspectProfile;
const crmTransfer2026Mapped=crmTransfer2026Normalize({prospect_profile:{name:'Mario Rossi',profession:'Nutrizionista',organization:'Studio Alfa',location:'Milano',identity_status:'Possibile profilo individuale',entity_type:'Possibile profilo individuale',segment:'wellness_pro',confidence:'alta',priority:'Alta · verifica prioritaria',priority_reason:'Ruolo e identità da verificare'}},'Mario Rossi - Nutrizionista');
assert.equal(crmTransfer2026Mapped.name,'Mario Rossi');
assert.equal(crmTransfer2026Mapped.profession,'Nutrizionista');
assert.equal(crmTransfer2026Mapped.company_brand,'Studio Alfa');
assert.equal(crmTransfer2026Mapped.location,'Milano');
assert.equal(crmTransfer2026Mapped.segment,'wellness_pro');
const crmTransfer2026Fallback=crmTransfer2026Normalize({prospect_profile:{name:'Non rilevato con certezza',profession:'Non confermata',organization:'Non rilevata',location:'Non rilevata'}},'Pagina professionale - Studio Beta');
assert.equal(crmTransfer2026Fallback.name,'Prospect senza nome · da identificare','A missing individual name must remain an explicit placeholder, never inherit the source title');
assert.equal(crmTransfer2026Fallback.source_title,'Pagina professionale - Studio Beta','The original source title must be preserved separately from the individual name');
assert.equal(crmTransfer2026Fallback.profession,'','Unconfirmed profession placeholders must not be written as CRM data');
assert.equal(crmTransfer2026Fallback.company_brand,'');
assert.equal(crmTransfer2026Fallback.location,'');
assert.ok(archiveHtml.includes('prospect_profile:prospectProfile'),'The CRM must preserve the normalized prospect profile in evidence metadata');
assert.ok(archiveHtml.includes('target_classification:quality.target_classification'),'The CRM must preserve the original target classification');
assert.ok(archiveHtml.includes('name:prospectProfile.name,profession:prospectProfile.profession,company_brand:prospectProfile.company_brand,location:prospectProfile.location'),'The CRM Lead must receive the mapped name, profession, organization and location');

assert.ok(archiveHtml.includes("Prossima azione: '+(fit.suggested_next_step"));


assert.ok(searchHtml.includes('function assessLeadPriority('));
assert.ok(searchHtml.includes('commercialFit.priority_components=leadPriority'));
assert.ok(searchHtml.includes('Acquisisci come ricerca da qualificare'));
assert.ok(searchHtml.includes("const category=outcome==='customer_potential'?'final_customer':outcome==='partner_potential'?'potential_partner':'research_result'"));
const leadPriorityStart=searchHtml.indexOf('function assessLeadPriority(');
const leadPriorityEnd=searchHtml.indexOf('function buildProspectProfile(',leadPriorityStart);
assert.ok(leadPriorityStart>=0&&leadPriorityEnd>leadPriorityStart,'Lead priority helper must exist');
const leadPriorityContext={};
vm.runInNewContext(searchHtml.slice(leadPriorityStart,leadPriorityEnd)+';this.assessLeadPriority=assessLeadPriority;',leadPriorityContext);
const assessLeadPriority=leadPriorityContext.assessLeadPriority;
const sourceQuality={quality_score:90,published_at:'2026-11-01'};
const contacts={emails:['mario@example.it'],phones:[],whatsapp:[],socials:[]};
const completeProfile={name:'Mario Rossi',profession:'Nutrizionista',organization:'Studio Alfa',location:'Milano'};
const explicitPartnerPriority=assessLeadPriority({commercial_outcome:'partner_potential',segment_match:true},{individual:true,evidence:[{kind:'Ruolo o professione'}]},{},{...sourceQuality},contacts,completeProfile);
assert.equal(explicitPartnerPriority.eligible,true);
assert.ok(explicitPartnerPriority.priority_score>=80);
assert.equal(explicitPartnerPriority.role_documented,true);
const genericProfessionalPriority=assessLeadPriority({commercial_outcome:'generic_result',segment_match:true},{individual:true,evidence:[{kind:'Ruolo o professione'}]},{},{...sourceQuality},contacts,completeProfile);
assert.equal(genericProfessionalPriority.priority_score,0,'A relevant professional without explicit intent must not enter the commercial priority list');
assert.equal(genericProfessionalPriority.eligible,false);
const partnerWithoutRole=assessLeadPriority({commercial_outcome:'partner_potential',segment_match:true},{individual:true,evidence:[]},{},{...sourceQuality},contacts,completeProfile);
assert.equal(partnerWithoutRole.priority_score,0,'A partner prospect needs a documented professional role');
const customerWithoutProfessionalRole=assessLeadPriority({commercial_outcome:'customer_potential',segment_match:true},{individual:true,evidence:[]},{},{...sourceQuality},{emails:[],phones:[],whatsapp:[],socials:[]},{name:'Anna Bianchi',profession:'Non confermata',organization:'Non rilevata',location:'Milano'});
assert.equal(customerWithoutProfessionalRole.eligible,true,'A customer request does not require a professional role');
assert.ok(customerWithoutProfessionalRole.priority_score<explicitPartnerPriority.priority_score);
const noDatePriority=assessLeadPriority({commercial_outcome:'partner_potential',segment_match:true},{individual:true,evidence:[{kind:'Ruolo o professione'}]},{},{quality_score:50,published_at:null},contacts,completeProfile);
assert.ok(noDatePriority.source_score<explicitPartnerPriority.source_score,'Missing source date must lower the source-quality component');


assert.ok(searchHtml.includes('function classifyLeadQueue('));
assert.ok(searchHtml.includes('Prospect organizzati per priorità operativa'));
assert.ok(searchHtml.includes('1. Priorità alta · prospect con prove solide'));
assert.ok(searchHtml.includes('2. Da approfondire · profili pertinenti, informazioni incomplete'));
assert.ok(searchHtml.includes('3. Da escludere · aziende, identità non confermate o risultati non idonei'));
const queueStart=searchHtml.indexOf('function classifyLeadQueue(');
const queueEnd=searchHtml.indexOf('function assessLeadPriority(',queueStart);
assert.ok(queueStart>=0&&queueEnd>queueStart,'Operational queue classifier must exist');
const queueContext={};
vm.runInNewContext(searchHtml.slice(queueStart,queueEnd)+';this.classifyLeadQueue=classifyLeadQueue;',queueContext);
const classifyLeadQueue=queueContext.classifyLeadQueue;
const baseQueueProspect={person_confirmed:true,qualification_status:'Prospect interessante · da verificare',source_quality:{quality_score:90,published_at:'2026-11-01T00:00:00.000Z',age_days:13},commercial_fit:{commercial_outcome:'partner_potential',priority_score:85,priority_components:{eligible:true,role_documented:true}}};
assert.equal(classifyLeadQueue(baseQueueProspect).code,'high','An explicit, evidenced, recent individual partner prospect belongs in high priority');
assert.equal(classifyLeadQueue({...baseQueueProspect,commercial_fit:{...baseQueueProspect.commercial_fit,commercial_outcome:'generic_result'}}).code,'review','A relevant person without explicit commercial intent must be reviewed, not prioritized');
assert.equal(classifyLeadQueue({...baseQueueProspect,source_quality:{quality_score:90,published_at:null,age_days:null}}).code,'review','A source without a publication date cannot enter high priority');
assert.equal(classifyLeadQueue({...baseQueueProspect,person_confirmed:false}).code,'exclude','An unconfirmed individual identity must be excluded');
assert.equal(classifyLeadQueue({...baseQueueProspect,commercial_fit:{...baseQueueProspect.commercial_fit,commercial_outcome:'not_suitable'}}).code,'exclude','Unsuitable results must be excluded');
assert.equal(classifyLeadQueue({...baseQueueProspect,commercial_fit:{...baseQueueProspect.commercial_fit,commercial_outcome:'customer_potential',priority_components:{eligible:true,role_documented:false}}}).code,'high','An explicit customer request does not require a professional role');


assert.ok(searchHtml.includes('function buildProspectSearchQuery('));
assert.ok(searchHtml.includes('function getProspectSearchLane('));
assert.ok(searchHtml.includes('4 ricerche prospect senza vincolo aziendale'));
const queryBuilderStart=searchHtml.indexOf('function buildProspectSearchQuery(');
const queryBuilderEnd=searchHtml.indexOf('function build(',queryBuilderStart);
assert.ok(queryBuilderStart>=0&&queryBuilderEnd>queryBuilderStart,'Prospect query builder and source-lane selector must exist');
const queryBuilderContext={segmentExclusions:{wellness_pro:' -directory -annunci'}};
vm.runInNewContext(searchHtml.slice(queryBuilderStart,queryBuilderEnd)+';this.buildProspectSearchQuery=buildProspectSearchQuery;this.getProspectSearchLane=getProspectSearchLane;',queryBuilderContext);
const buildProspectSearchQuery=queryBuilderContext.buildProspectSearchQuery;
const getProspectSearchLane=queryBuilderContext.getProspectSearchLane;
const neutralQuery=buildProspectSearchQuery('(nutrizionista OR dietista)','Italia','', '', 'wellness_pro', ['omega-3','BalanceTest'], false, 'site:linkedin.com/in');
assert.ok(neutralQuery.includes('Italia site:linkedin.com/in'));
assert.ok(!neutralQuery.includes('omega-3')&&!neutralQuery.includes('BalanceTest'),'Company-specific product terms must not narrow general prospect discovery queries');
const focusedQuery=buildProspectSearchQuery('(nutrizionista OR dietista)','Milano Lombardia','', 'Zinzino', 'wellness_pro', ['omega-3','BalanceTest'], true, '');
assert.ok(focusedQuery.includes('"Milano Lombardia"'));
assert.ok(focusedQuery.includes('("omega-3" OR "BalanceTest")'));
assert.ok(focusedQuery.includes('-directory -annunci'));
assert.equal(buildProspectSearchQuery('networker','Italia','linkedin.com','','other_networker',[],false,'').includes('site:linkedin.com/in'),true,'LinkedIn searches must target individual profile URLs, not company pages');
const laneScopes=[0,1,2,3,4].map(index=>getProspectSearchLane(index,'',true).scope);
assert.deepEqual(laneScopes,['site:linkedin.com/in','site:instagram.com','site:facebook.com','','']);
assert.equal(getProspectSearchLane(0,'facebook.com',true).scope,'site:facebook.com','An explicitly selected source must override the default source lane');
assert.equal(getProspectSearchLane(4,'',true).label,'Recapiti professionali pubblici · email, telefono e WhatsApp');
assert.ok(searchHtml.includes('const laneQuery=i===4?q+'), 'the fifth source lane must explicitly search publicly listed contact details');


const boundaryQueueProspect={...baseQueueProspect,commercial_fit:{...baseQueueProspect.commercial_fit,priority_score:60},source_quality:{quality_score:60,published_at:'2026-11-14T00:00:00.000Z',age_days:730}};
assert.equal(classifyLeadQueue(boundaryQueueProspect).code,'high','The exact minimum score, source quality and two-year freshness boundary must be accepted');
assert.equal(classifyLeadQueue({...boundaryQueueProspect,source_quality:{...boundaryQueueProspect.source_quality,age_days:731}}).code,'review','A source older than two years must be reviewed');
assert.equal(classifyLeadQueue({...boundaryQueueProspect,source_quality:{...boundaryQueueProspect.source_quality,quality_score:59}}).code,'review','A source below the minimum quality threshold must be reviewed');
assert.equal(classifyLeadQueue({...boundaryQueueProspect,commercial_fit:{...boundaryQueueProspect.commercial_fit,priority_components:{eligible:false,role_documented:true}}}).code,'review','A prospect failing the eligibility gate must not enter high priority');
assert.equal(classifyLeadQueue({...boundaryQueueProspect,commercial_fit:{...boundaryQueueProspect.commercial_fit,commercial_outcome:'customer_potential',priority_components:{eligible:true,role_documented:false}}}).code,'high','A qualified customer request must not be blocked by the partner-only professional-role requirement');

const productionPriorityStart=searchHtml.indexOf('commercialFit.priority_score=leadPriority.priority_score');
const productionComponentsStart=searchHtml.indexOf('commercialFit.priority_components=leadPriority',productionPriorityStart);
const productionCardQueue=searchHtml.indexOf('card.dataset.queue=classifyLeadQueue(',productionComponentsStart);
const productionDailyEntry=searchHtml.indexOf('const dailyEntry={',productionCardQueue);
const productionDailyQueue=searchHtml.indexOf('dailyEntry.queue=classifyLeadQueue(dailyEntry)',productionDailyEntry);
assert.ok(productionPriorityStart>=0&&productionComponentsStart>productionPriorityStart&&productionCardQueue>productionComponentsStart&&productionDailyEntry>productionCardQueue&&productionDailyQueue>productionDailyEntry,'Production prospect flow must assign the computed priority and its components before classifying both the visible card and saved daily prospect');
assert.ok(searchHtml.slice(productionDailyEntry,productionDailyQueue).includes('commercial_fit:commercialFit'),'The saved daily prospect must retain the same commercial-fit assessment used for queue classification');
assert.ok(searchHtml.slice(productionDailyEntry,productionDailyQueue).includes('source_quality:sourceQuality'),'The saved daily prospect must retain source-quality evidence for freshness and reliability gates');
assert.ok(searchHtml.slice(productionDailyEntry,productionDailyQueue).includes('person_confirmed:assessment.individual'),'The saved daily prospect must retain the individual-identity gate');

console.log('NEXTWAY company configuration contract: PASS');

assert.ok(archiveHtml.includes('getIndex(){'));
assert.ok(archiveHtml.includes('identity_keys:[...new Set(identityKeys)]'));
assert.ok(searchHtml.includes('const SEARCH_HISTORY_LIMIT=10'));
assert.ok(searchHtml.includes('function saveSearchHistory(prospects)'));
assert.ok(searchHtml.includes('function renderSearchHistory()'));
assert.ok(searchHtml.includes("const archiveStatus=crmMatch?.status==='In follow-up'?'followup':alreadyAcquired?'acquired':'new'"), 'Search results must distinguish new, acquired and follow-up CRM records');
assert.ok(searchHtml.includes('Già presente nel CRM'));

assert.ok(archiveHtml.includes("status:String(lead.status||'Da verificare')"));
assert.ok(archiveHtml.includes("prospects};"));
assert.ok(searchHtml.includes("crm_status:crmMatch?.status||''"));
assert.ok(searchHtml.includes("DA RICONTATTARE · IN FOLLOW-UP"));
assert.ok(searchHtml.includes("followupCount"));


// Search-history persistence regression: authenticated owner, refresh-safe snapshots and isolation.

assert.ok(searchHtml.includes("function searchHistoryKey(ownerId=searchHistoryOwnerId)"), 'Search history must be scoped directly to the authenticated owner id');
assert.ok(!searchHtml.includes("window.NEXTWAY_LOCAL_ARCHIVE?.getOwner?.()"), 'Search history must not depend on the archive page global');
assert.ok(searchHtml.includes('async function initializeSearchHistory('), 'Search history owner must be initialized after the cloud client loads');
assert.ok(searchHtml.includes("document.addEventListener('DOMContentLoaded',async()=>{await initializeSearchHistory();refreshBridgeTestControls();},{once:true});"), 'Search history initialization must run after the cloud script DOMContentLoaded handler');
assert.ok(searchHtml.indexOf('<script src="/nextway-cloud.js"></script>') < searchHtml.indexOf("document.addEventListener('DOMContentLoaded',async()=>{await initializeSearchHistory();"), 'Search history initialization must be registered after the cloud client initialization handler');
assert.ok(searchHtml.includes('setSearchHistoryOwner(s.user.id)'), 'A completed search must set the authenticated owner before saving history');
assert.ok(searchHtml.includes('function snapshotSearchHistoryProspect(p)'), 'Search history must preserve a recoverable prospect snapshot');
assert.ok(searchHtml.includes('source_evidence:sourceEvidence'), 'Saved prospects must retain source evidence for later review');
assert.ok(searchHtml.includes("if(!saveSearchHistory(dailyProspects))"), 'A failed local save must be reported instead of silently ignored');

const historyStart=searchHtml.indexOf('const SEARCH_HISTORY_LIMIT=10;');
const historyEnd=searchHtml.indexOf('function classifyNextBestAction(',historyStart);
assert.ok(historyStart>=0&&historyEnd>historyStart,'Search history implementation block must be extractable for regression tests');
const historySandbox={
 window:{addEventListener(){}},
 localStorage:{data:new Map(),getItem(key){return this.data.has(key)?this.data.get(key):null;},setItem(key,value){this.data.set(key,String(value));}},
 document:{getElementById(){return null;}},
 $:(id)=>id==='segment'?{value:'wellness_pro'}:id==='area'?{value:'Italia'}:['run-bridge-test','clean-bridge-test'].includes(id)?{addEventListener(){}}:null,
 safeUrl:(value)=>{try{const url=new URL(String(value||''));return ['http:','https:'].includes(url.protocol)?url.href:'';}catch{return '';}},
 canonicalProspectUrl:(value)=>{try{const url=new URL(String(value||''));url.hash='';url.pathname=url.pathname.replace(/\/+$/,'')||'/';return url.href.replace(/\/$/,'').toLowerCase();}catch{return ''; }},
 console
};
vm.runInNewContext("let searchHistoryOwnerId='';"+searchHtml.slice(historyStart,historyEnd)+';this.searchHistoryKey=searchHistoryKey;this.setSearchHistoryOwner=setSearchHistoryOwner;this.readSearchHistory=readSearchHistory;this.saveSearchHistory=saveSearchHistory;this.snapshotSearchHistoryProspect=snapshotSearchHistoryProspect;this.markSearchHistoryAcquired=markSearchHistoryAcquired;',historySandbox);
const historyOwner='123e4567-e89b-42d3-a456-426614174000';
assert.equal(historySandbox.searchHistoryKey(),null,'History must not write to an unknown owner scope');
assert.equal(historySandbox.saveSearchHistory([{url:'https://example.com'}]),false,'History save must fail closed until an authenticated owner is known');
assert.equal(historySandbox.localStorage.data.size,0,'No owner-scoped history key must be written before authentication');
assert.equal(historySandbox.setSearchHistoryOwner(historyOwner),true,'Authenticated owner id must initialize history');
const historyProspect={title:'Andrea Fabbri · Nutrizionista',url:'https://www.linkedin.com/in/andrea-fabbri-8039157b',identity_keys:['linkedin:andrea-fabbri-8039157b'],profile:{name:'Andrea Fabbri',profession:'Nutrizionista',location:'Roma'},role:'Nutrizionista',qualification_status:'Prospect interessante · da verificare',commercial_fit:{priority_score:42},source_evidence:[{url:'https://www.linkedin.com/in/andrea-fabbri-8039157b',title:'Andrea Fabbri',snippet:'Profilo professionale',evidence:'Nutrizionista · Roma'}],emails:[],phones:[],socials:[]};
assert.equal(historySandbox.saveSearchHistory([historyProspect]),true,'A completed search must persist the prospect snapshot');
const savedHistory=historySandbox.readSearchHistory();
assert.equal(savedHistory.length,1);
assert.equal(savedHistory[0].prospects[0].name,'Andrea Fabbri');
assert.equal(savedHistory[0].prospects[0].role,'Nutrizionista');
assert.equal(savedHistory[0].prospects[0].profile.location,'Roma');
assert.equal(savedHistory[0].prospects[0].source_evidence[0].evidence,'Nutrizionista · Roma','History must preserve source evidence needed to re-evaluate a prospect after refresh');
assert.equal(historySandbox.searchHistoryKey('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),'nextway_search_history_v1:aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
const otherHistoryOwner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
assert.equal(historySandbox.setSearchHistoryOwner(otherHistoryOwner),true);
assert.equal(historySandbox.saveSearchHistory([historyProspect]),true,'A second owner must be able to maintain a separate search history');
historySandbox.setSearchHistoryOwner(historyOwner);
assert.equal(historySandbox.readSearchHistory(otherHistoryOwner)[0].prospects[0].archive_status,'new');
assert.equal(savedHistory[0].prospects[0].archive_status,'new','New search results must start as not yet acquired');
historySandbox.markSearchHistoryAcquired(historyProspect.url,historyProspect.identity_keys);
const acquiredHistory=historySandbox.readSearchHistory();
assert.equal(acquiredHistory[0].prospects[0].archive_status,'acquired','Manual CRM acquisition must update the saved history record');
assert.equal(historySandbox.readSearchHistory(otherHistoryOwner)[0].prospects[0].archive_status,'new','Acquisition status must not leak across owner scopes');
assert.equal(JSON.parse(historySandbox.localStorage.getItem('nextway_search_history_v1:'+historyOwner))[0].prospects[0].archive_status,'acquired','Acquisition status must survive a browser-page reload');


const canonicalBridgeMatch=cloudHtml.match(/function canonicalSearchArchiveUrl\(value\)\{[\s\S]*?\n \}/);
const bridgeMatch=cloudHtml.match(/function addSearchLeadToLocalArchive\(userId,record\)\{[\s\S]*?\n \}/);
assert.ok(canonicalBridgeMatch,'Production canonical URL normalizer must be extractable for behavioral tests');
assert.ok(bridgeMatch,'Search archive bridge implementation must be extractable for behavioral tests');
const bridgeSandbox={
 localStorage:{data:new Map(),getItem(key){return this.data.has(key)?this.data.get(key):null;},setItem(key,value){this.data.set(key,String(value));}},
 Date,Math,URL,
 localArchiveKey:(userId)=>{if(typeof userId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId))throw new Error('Profilo non valido per archivio locale.');return 'nextway_ai_records_v1:'+userId;},
 safeHttpUrl:(value)=>{try{const url=new URL(String(value||''));return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password?url.href:'';}catch{return '';}},
 readSearchArchiveRows(userId){try{const rows=JSON.parse(this.localStorage.getItem(this.localArchiveKey(userId))||'[]');return Array.isArray(rows)?rows:[];}catch{return [];}},
 readSearchArchiveMeta(lead){const notes=String(lead?.notes||''),marker='[NEXTWAY_PROSPECT_METADATA_V1]',at=notes.lastIndexOf(marker);if(at<0)return {};try{return JSON.parse(notes.slice(at+marker.length).trim())||{};}catch{return {};}}
};
vm.runInNewContext(canonicalBridgeMatch[0]+'\n'+bridgeMatch[0]+';this.addSearchLeadToLocalArchive=addSearchLeadToLocalArchive;',bridgeSandbox);
const bridgeOwner='123e4567-e89b-42d3-a456-426614174000';
const bridgeRecord={title:'Andrea Fabbri · Nutrizionista',url:'https://www.linkedin.com/in/andrea-fabbri-8039157b/?utm_source=test#bio',evidence:'Profilo professionale pubblico · nutrizionista · Roma',category:'research_result',identity_keys:['linkedin:andrea-fabbri-8039157b'],evidence_quality:{prospect_profile:{name:'Andrea Fabbri',profession:'Nutrizionista',location:'Roma'}}};
const bridgeSaved=bridgeSandbox.addSearchLeadToLocalArchive(bridgeOwner,bridgeRecord);
assert.equal(bridgeSaved.duplicate,false,'First manual acquisition must create one local archive lead');
assert.equal(bridgeSaved.lead.name,'Andrea Fabbri');
assert.equal(bridgeSaved.lead.profession,'Nutrizionista');
assert.equal(bridgeSaved.lead.category,'research_result','Unqualified search results must retain research_result category in the local archive');
assert.equal(bridgeSaved.lead.requires_manual_qualification,true,'Search-acquired prospects must require explicit manual qualification before cloud sync');
assert.equal(bridgeSandbox.readSearchArchiveRows(bridgeOwner).length,1,'Acquisition must persist exactly one lead in the authenticated owner archive');
assert.ok(bridgeSandbox.readSearchArchiveRows(bridgeOwner)[0].notes.includes('[NEXTWAY_PROSPECT_METADATA_V1]'),'Acquisition must preserve structured prospect metadata in the local archive');
assert.equal(bridgeSandbox.readSearchArchiveRows(bridgeOwner)[0].url,bridgeRecord.url,'Acquisition must preserve the original source URL');
assert.equal(bridgeSandbox.readSearchArchiveRows('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa').length,0,'Acquired leads must remain isolated by owner');
const bridgeDuplicate=bridgeSandbox.addSearchLeadToLocalArchive(bridgeOwner,{...bridgeRecord,url:'https://linkedin.com/in/andrea-fabbri-8039157b',identity_keys:[]});
assert.equal(bridgeDuplicate.duplicate,true,'Canonical URL matching must detect duplicates across www, tracking parameters, fragments and trailing slashes even without identity keys');
assert.equal(bridgeSandbox.readSearchArchiveRows(bridgeOwner).length,1,'Duplicate acquisition must not create a second lead');
const identityDuplicate=bridgeSandbox.addSearchLeadToLocalArchive(bridgeOwner,{...bridgeRecord,url:'https://example.org/another-public-page',identity_keys:['linkedin:andrea-fabbri-8039157b']});
assert.equal(identityDuplicate.duplicate,true,'Stable public identity keys must prevent duplicate acquisition across different source URLs');
assert.throws(()=>bridgeSandbox.addSearchLeadToLocalArchive('invalid-owner',bridgeRecord),/Profilo non valido/,'Archive acquisition must reject an invalid owner scope');
assert.throws(()=>bridgeSandbox.addSearchLeadToLocalArchive(bridgeOwner,{...bridgeRecord,url:'javascript:alert(1)'}),/URL della fonte non valido/,'Archive acquisition must reject unsafe source URLs');
assert.throws(()=>bridgeSandbox.addSearchLeadToLocalArchive(bridgeOwner,{...bridgeRecord,evidence:''}),/non contiene titolo o evidenza/,'Archive acquisition must reject records without public evidence');
assert.equal(bridgeSandbox.readSearchArchiveRows(bridgeOwner).length,1,'Rejected and duplicate acquisitions must not mutate the local archive');


const syntheticBridgeTest=bridgeSandbox.addSearchLeadToLocalArchive(bridgeOwner,{title:'TEST TECNICO NEXTWAY — NON È UN PROSPECT',url:'https://example.com/nextway-bridge-test',evidence:'Record sintetico esclusivamente tecnico.',is_test:true,evidence_quality:{prospect_profile:{name:'TEST TECNICO NEXTWAY'}}});
assert.equal(syntheticBridgeTest.duplicate,false,'The local bridge must allow a dedicated synthetic test record');
assert.equal(syntheticBridgeTest.lead.is_test,true,'Synthetic bridge records must carry the test-only marker');
const rowsWithTest=bridgeSandbox.readSearchArchiveRows(bridgeOwner);
assert.equal(rowsWithTest.length,2,'A synthetic test must be written to the same owner-scoped archive');
assert.equal(rowsWithTest.filter(row=>row.is_test).length,1,'Exactly one test record must be marked as technical');
const rowsAfterCleanup=rowsWithTest.filter(row=>!(row.id===syntheticBridgeTest.lead.id&&row.is_test===true));
bridgeSandbox.localStorage.setItem('nextway_ai_records_v1:'+bridgeOwner,JSON.stringify(rowsAfterCleanup));
assert.equal(bridgeSandbox.readSearchArchiveRows(bridgeOwner).length,1,'Removing the synthetic test must preserve all real archive rows');
assert.equal(bridgeSandbox.readSearchArchiveRows(bridgeOwner)[0].is_test,false,'Cleanup must leave the real lead unchanged and explicitly non-test');
assert.ok(searchHtml.includes('id="bridge-test-panel"'),'The search page must expose the controlled local bridge test');
assert.ok(searchHtml.includes('id="run-bridge-test"')&&searchHtml.includes('id="clean-bridge-test"'),'The local test must have explicit run and cleanup controls');
assert.ok(searchHtml.includes('removeBridgeTestRecord()'),'The UI must provide a dedicated cleanup operation');
assert.ok(archiveHtml.includes("x.is_test?' <span class=\"tag\">TEST TECNICO</span>':''"),'The archive must visibly label technical test records');
assert.ok(archiveHtml.includes('data.filter(x=>!x.is_test)'),'Technical test records must remain excluded from archive counters');


const falseNameProfile=crmTransfer2026VmContext.buildProspectProfile(
 'Gianluca Sasso','Sono sempre stato in contatto con professionisti del settore nutrizione','',
 'https://www.linkedin.com/in/gianluca-sasso-768889198',
 {emails:[],phones:[],whatsapp:[],socials:[]},
 {individual:true,score:85,role:'Professionista salute e benessere',entityType:'Possibile profilo individuale'},
 {primary:'Professionista coerente · interesse non dichiarato',segment:'health_wellness',confidence:'media',role:'Professionista salute e benessere'}
);
assert.equal(falseNameProfile.name,'Gianluca Sasso','The source title must take precedence over a false “sono…” name extracted from a snippet');
assert.equal(falseNameProfile.profession,'Professionista salute e benessere','Do not infer a specific qualification from a generic reference to the nutrition sector');
const titleRoleProfile=crmTransfer2026VmContext.buildProspectProfile(
 'Matteo Mosca - Personal Trainer ISSA / Osteopata TCIO - Virgin Active Italia',
 'Contenuti e attività nel settore nutrizione','',
 'https://www.linkedin.com/in/matteo-mosca-202b7a200',
 {emails:[],phones:[],whatsapp:[],socials:[]},
 {individual:true,score:85,role:'Professionista salute e benessere',entityType:'Possibile profilo individuale'},
 {primary:'Professionista coerente · interesse non dichiarato',segment:'health_wellness',confidence:'media',role:'Professionista salute e benessere'}
);
assert.equal(titleRoleProfile.name,'Matteo Mosca');
assert.equal(titleRoleProfile.profession,'Personal trainer','Profession information in the page title must take precedence over unrelated snippet text');
assert.ok(searchHtml.includes("'stato_identita'"));
assert.ok(searchHtml.includes("'origine_nominativo'"));
assert.ok(searchHtml.includes("'stato_contattabilita'"));
assert.ok(searchHtml.includes("'recapiti_associati_persona'"));
assert.ok(searchHtml.includes("'esito_commerciale'"));
assert.ok(searchHtml.includes("p.commercial_fit?.commercial_outcome_label"));

console.log('NEXTWAY search history persistence contract: PASS');

assert.ok(archiveHtml.includes("deploy-preview-\\d+--misura-test-benessere\\.netlify\\.app"), 'Demo mode must be restricted to numbered Netlify deploy-preview hosts.');
assert.ok(archiveHtml.includes("name:'Martina Rossi · LEAD DIMOSTRATIVO'"), 'Demo mode must use a clearly fictional lead.');
assert.ok(archiveHtml.includes('MODALITÀ DIMOSTRATIVA'), 'Demo mode must be clearly disclosed in the UI.');
assert.ok(archiveHtml.includes("id=\"accountNotice\""), 'The general account notice must be replaceable in demo mode.');
assert.ok(archiveHtml.includes("Questa è una dimostrazione isolata di NEXTWAY."), 'Demo mode must replace account and archive instructions with a demo-specific notice.');
assert.ok(archiveHtml.includes("id=\"nextwayFooter\""), 'The footer must be replaceable in demo mode.');
assert.ok(archiveHtml.includes("Nessun account, archivio locale, database cloud o servizio AI viene utilizzato."), 'The demo footer must not imply real account, cloud, or AI activity.');
assert.ok(archiveHtml.includes("url:''"), 'The fictional demo lead must not contain a navigable source URL.');
assert.ok(archiveHtml.includes("recordsWithUrl.length-new Set(recordsWithUrl.map(x=>x.url.trim().toLowerCase())).size"), 'The duplicate URL counter must ignore records without a URL.');
assert.ok(archiveHtml.includes("NEXTWAY_DEMO_MODE?'Nessuna fonte reale · dato fittizio'"), 'Demo lead source must be presented as fictional text, not as a real source link.');

assert.ok(archiveHtml.includes("document.querySelectorAll('button,input,select,textarea').forEach(control=>{control.disabled=true;});"), 'All interactive controls must be disabled in demo mode.');
const cloudSource=fs.readFileSync('nextway-cloud.js', 'utf8');
assert.ok(cloudSource.includes("get('nextway_demo')==='1'")&&cloudSource.includes("deploy-preview-\\d+--misura-test-benessere\\.netlify\\.app"), 'Cloud authentication and synchronization must be bypassed only on numbered deploy previews in demo mode.');
assert.ok(archiveHtml.includes("url:'',")&&archiveHtml.includes("sources:[{url:'https://example.invalid/profilo/martina-rossi-277082236'"), 'The demo must keep its primary Lead URL empty and store the non-resolving test source only as metadata.');

const contactValidationContext={
 readProspectMetadata:lead=>lead.demoMetadata||{},
 mergeLeadPublicContactSets:(...sets)=>{const result={emails:[],phones:[],whatsapp:[],socials:[]};for(const set of sets){if(!set||typeof set!=='object')continue;for(const key of Object.keys(result)){if(Array.isArray(set[key]))result[key].push(...set[key]);}}return result;},
 safeHttpUrl:value=>{try{const url=new URL(String(value));return ['http:','https:'].includes(url.protocol)?url.href:'';}catch{return '';}},
 URL
};
const contactsStart=archiveHtml.indexOf('function getLeadPublicContacts(lead)');
const contactsEnd=archiveHtml.indexOf('function renderLeadSources(lead)',contactsStart);
assert.ok(contactsStart>=0&&contactsEnd>contactsStart,'Public contact validation helper must be available for isolated regression testing.');
vm.runInNewContext(archiveHtml.slice(contactsStart,contactsEnd)+';this.getLeadPublicContacts=getLeadPublicContacts;',contactValidationContext);
const contactValidationLead={public_contacts:{emails:[],phones:['277082236','+39 333 123 4567'],whatsapp:[],socials:[]},demoMetadata:{sources:[{url:'https://example.invalid/profilo/martina-rossi-277082236'}]}};
const validatedContacts=contactValidationContext.getLeadPublicContacts(contactValidationLead);
assert.deepEqual([...validatedContacts.phones],['+39 333 123 4567'],'A numeric identifier embedded in a source URL must never be treated as a phone number.');
assert.ok(archiveHtml.includes("identity_status:'Identità individuale non confermata'")&&archiveHtml.includes("identity_check:'pending'"), 'Demo lead must remain unverified because its identity and source are fictional.');
assert.ok(archiveHtml.includes("category:'research_result'")&&archiveHtml.includes("partner_type:''")&&archiveHtml.includes("commercial_audience:''"), 'Demo lead must remain unclassified in CRM, partner profile and commercial path.');
assert.ok(archiveHtml.includes("segment:'unclassified'")&&archiveHtml.includes("target_classification:{role:'',primary:'unclassified',segment:'unclassified'}"), 'Demo lead must not infer a wellness segment or role without authentic evidence.');
assert.ok(archiveHtml.includes("priority:'Da approfondire'")&&archiveHtml.includes("evidence_quality:{score:0,identityScore:0,relevanceScore:0,evidenceScore:0"), 'Demo lead must not receive high documentary priority without authentic evidence.');
assert.ok(archiveHtml.includes("Scheda dimostrativa: cronologia, attività, archiviazione, conversione e altre azioni sono disabilitate."), 'Demo-only action notice must not imply actions can be enabled by cloud sync.');


// Commercial audience regression: healthcare professionals and business partners
// must follow distinct message paths, even when the CRM category is broad or stale.
const audienceHelperStart=archiveHtml.indexOf('function resolveMessageAudience(');
const audienceHelperEnd=archiveHtml.indexOf('\nfunction renderLeadMessageDraft(',audienceHelperStart);
assert.ok(audienceHelperStart>=0&&audienceHelperEnd>audienceHelperStart,'The commercial audience resolver must be available for isolated regression testing.');
const audienceSandbox={
  visibleLeadNotes:lead=>String(lead?.notes||'')
};
vm.runInNewContext(
  archiveHtml.slice(audienceHelperStart,audienceHelperEnd)+';this.resolveMessageAudience=resolveMessageAudience;',
  audienceSandbox
);
const resolveAudience=audienceSandbox.resolveMessageAudience;
const partnerSource=['network marketing','sviluppo delle relazioni e attività commerciale'];
assert.equal(
  resolveAudience('professional',{profession:'Professionista del network marketing',category:'wellness_professional'},'Professionista del network marketing',partnerSource),
  'partner',
  'A network marketing professional must receive the Partner path, not the wellness-professional path.'
);
assert.equal(
  resolveAudience('professional',{profession:'Networker',category:'wellness_professional'},'Networker',[]),
  'partner',
  'An explicit networker profile must override a generic wellness-professional CRM category.'
);
assert.equal(
  resolveAudience('professional',{profession:'Ex-networker',category:'research_result'},'Ex-networker',[]),
  'partner',
  'An ex-networker must be classified on the Partner path.'
);
assert.equal(
  resolveAudience('professional',{profession:'Imprenditore',category:'research_result'},'Imprenditore',[]),
  'partner',
  'An entrepreneur must be classified on the Partner path.'
);
assert.equal(
  resolveAudience('professional',{profession:'',category:'research_result',public_evidence:'Sta cercando una seconda entrata'},'seconda entrata',[]),
  'partner',
  'A documented interest in a second income must use the Partner path.'
);
assert.equal(
  resolveAudience('professional',{profession:'Medico',category:'wellness_professional',public_evidence:'Interesse per il network marketing'},'Medico network marketing',[]),
  'professional',
  'A healthcare professional who also has network-marketing context must retain the option to use the professional path.'
);
assert.equal(
  resolveAudience('partner',{profession:'Medico',category:'wellness_professional'},'Medico',[]),
  'partner',
  'A dual-profile healthcare professional must still be able to choose the Partner path.'
);
assert.equal(
  resolveAudience('customer',{profession:'Networker',category:'potential_partner'},'Networker',[]),
  'customer',
  'An explicit customer message choice must remain available.'
);
assert.equal(
  resolveAudience('professional',{profession:'Consulente commerciale',category:'research_result'},'Consulente commerciale',[]),
  'professional',
  'Generic commercial experience alone must not trigger automatic Partner classification.'
);
assert.ok(archiveHtml.includes("const audience=['customer','professional','partner'].includes(mode)?mode:'professional'"),'Generated drafts must respect the audience explicitly selected by the user.');
assert.ok(archiveHtml.includes("approach.addEventListener('change',()=>{audienceNote.textContent='';refresh();});"),'Changing the recipient must not be overridden by automatic Partner classification.');
assert.ok(archiveHtml.includes('Percorso Partner selezionato automaticamente'),'The UI must explain automatic Partner-path classification.');
assert.ok(archiveHtml.includes("const initialAudience=category==='final_customer'?'customer':category==='potential_partner'||['networkers','ex_networkers','entrepreneurs','second_income','online_work'].includes(partnerType)?'partner'"),'Explicit Partner profile types must take priority over a broad wellness-professional CRM category.');


// Commercial positioning regression: distinct evidence-led hooks for each audience.
const messageRange=(startMarker,endMarker)=>{
  const start=archiveHtml.indexOf(startMarker);
  const end=archiveHtml.indexOf(endMarker,start);
  assert.ok(start>=0&&end>start,`Message generator section missing: ${startMarker}`);
  return archiveHtml.slice(start,end);
};
const messageResolverSource=messageRange('function resolveMessageAudience(','\nfunction renderLeadMessageDraft(');
const highlightsSource=messageRange(' function profileHighlights(','  function documentedCommercialProposal(');
const proposalSource=messageRange('  function documentedCommercialProposal(','  function tailoredCore(');
const coreSource=messageRange('  function tailoredCore(','  function drafts(mode){');
const messageSandbox={
  visibleLeadNotes:lead=>String(lead?.notes||''),
  window:{NEXTWAY_COMPANY_CONFIG:{active:{knowledgeBase:{documents:[
    {key:'balance_test',approvalStatus:'approved',extractionStatus:'extracted',languageCode:'it',marketCode:'IT'},
    {key:'balance_oil_plus',approvalStatus:'approved',extractionStatus:'extracted',languageCode:'it',marketCode:'IT'},
    {key:'customer_rewards',approvalStatus:'approved',extractionStatus:'extracted',languageCode:'it',marketCode:'IT'},
    {key:'partner_program',approvalStatus:'approved',extractionStatus:'extracted',languageCode:'it',marketCode:'IT'},
    {key:'compensation_plan',approvalStatus:'approved',extractionStatus:'extracted',languageCode:'it',marketCode:'EU'}
  ]}}}}
};
vm.runInNewContext(
  messageResolverSource+highlightsSource+proposalSource+coreSource+
  ';this.tailoredCore=tailoredCore;',
  messageSandbox
);
const messageOutputs=(audience,role,roleFocus,raw)=>['compare','client_value','collaboration','curiosity'].map(angle=>
  messageSandbox.tailoredCore.call(
    {raw,role,roleFocus,partnerType:''},
    audience,angle
  )
);
// The generator functions close over renderLeadMessageDraft locals, so evaluate
// the same function sections with a controlled lexical environment.
const makeMessageGenerator=new Function('raw','role','roleFocus','partnerType','window','visibleLeadNotes',
  messageResolverSource+highlightsSource+proposalSource+coreSource+
  ';return tailoredCore;'
);
const buildAudienceMessages=(audience,role,roleFocus,raw)=> {
  const tailored=makeMessageGenerator(raw,role,roleFocus,'',messageSandbox.window,messageSandbox.visibleLeadNotes);
  return ['compare','client_value','collaboration','curiosity'].map(angle=>tailored(audience,angle));
};
const professionalMessages=buildAudienceMessages('professional','nutrizionista','nutrizione clinica','nutrizionista');
const professionalSelectedForNetworker=buildAudienceMessages('professional','professionista del network marketing','sviluppo delle relazioni e attività commerciale','network marketing sviluppo delle relazioni attività commerciale');
assert.ok(professionalSelectedForNetworker.every(message=>/percorso professionale/i.test(message)&&!/network marketing|vendita diretta|opportunità imprenditoriale|Nasdaq First North|sviluppo delle relazioni e attività commerciale/i.test(message)), 'When Professional is manually selected, Partner-specific identity and commercial hooks must not leak into the professional message.');
const customerMessages=buildAudienceMessages('customer','cliente','alimentazione e attività fisica','alimentazione attività fisica');
const partnerMessages=buildAudienceMessages('partner','networker','network marketing e sviluppo team','network marketing team');
for(const [audience,messages] of [['professional',professionalMessages],['customer',customerMessages],['partner',partnerMessages]]){
  assert.equal(messages.length,4);
  assert.equal(new Set(messages).size,4,`The four approaches must remain distinct for ${audience}.`);
  for(const message of messages)assert.ok(message.trim()&&!/undefined|\[object Object\]/i.test(message),`Invalid ${audience} message output.`);
  for(const message of messages)assert.ok(!/ {2,}/.test(message),`Repeated spaces must be normalized in ${audience} messages.`);
}
assert.ok(professionalMessages.every(message=>/innovazione tecnologica|ricerca|test scientifici/i.test(message)),
  'Professional messages must highlight technological innovation, research and scientific testing.');
assert.ok(customerMessages.every(message=>/integrator|misurazion|parametri|punto di partenza/i.test(message)),
  'Customer messages must explain moving away from random supplementation and toward measurable starting points.');
assert.ok(customerMessages.every(message=>/non stabilisce da solo ogni necessità dell’organismo|non sostituisce il parere di un professionista sanitario/i.test(message)),
  'Every customer approach must retain the limitation that a test does not determine every individual need.');
assert.ok(partnerMessages.every(message=>/2005|Nasdaq First North/i.test(message)),
  'Partner messages must communicate the documented project history and company listing venue accurately.');
assert.ok([...professionalMessages,...customerMessages,...partnerMessages].every(message=>!/\bZinzino\b/i.test(message)),
  'The company brand name must never appear in first-contact messages for any audience.');
assert.ok(partnerMessages.every(message=>/NEXTWAY AI|AI Agent/i.test(message)),
  'Partner messages must communicate the NEXTWAY AI Agent architecture.');
assert.ok(partnerMessages.every(message=>/Per il mio team|del mio team/i.test(message)),
  'Partner messages must clearly present NEXTWAY AI as a tool made available to the sender’s own team.');
assert.ok(partnerMessages.every(message=>/Non è un prodotto da acquistare/i.test(message)),
  'Partner messages must clarify that NEXTWAY AI is not a separate product to purchase.');
assert.ok(partnerMessages.every(message=>/Italia/i.test(message)&&/fase di (sviluppo|crescita)/i.test(message)),
  'Partner messages must explain that the current development phase concerns the Italian market.');
assert.ok(partnerMessages.every(message=>/AI Agent|strumento operativo/i.test(message)),
  'Partner messages must describe NEXTWAY AI as practical operational support for the network.');
assert.ok(!partnerMessages.some(message=>/mercato (italiano )?(completamente )?libero|interamente a disposizione|nessuna concorrenza/i.test(message)),
  'Partner copy must not imply that the Italian market is entirely open or competition-free.');
assert.ok(![...professionalMessages,...customerMessages,...partnerMessages].some(message=>/azienda senza concorrenza|nessuna concorrenza/i.test(message)),
  'Commercial copy must not make an unsubstantiated no-competition claim.');
