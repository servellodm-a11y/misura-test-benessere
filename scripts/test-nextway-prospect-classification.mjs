import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync('nextway-motore-ricerca.html', 'utf8');
function extract(startMarker, endMarker) {
  const start = html.indexOf(startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Cannot extract ${startMarker}`);
  return html.slice(start, end);
}

const helpers = [
  extract('function assessProfessionalActivity(', 'function assessNetworkerActivity('),
  extract('function assessNetworkerActivity(', 'function assessCustomerIntent('),
  extract('function assessCustomerIntent(', 'function assessOpportunityIntent('),
  extract('function assessOpportunityIntent(', 'function assessSearchEvidence('),
  extract('function classifyProspectTarget(', 'function classifyNetworkerStage('),
  extract('function classifyNetworkerStage(', 'function extractPublicContacts(')
].join('\n');
const sandbox = {};
vm.runInNewContext(helpers + `
  this.assessOpportunityIntent = assessOpportunityIntent;
  this.classifyProspectTarget = classifyProspectTarget;
  this.assessProfessionalActivity = assessProfessionalActivity;
  this.assessNetworkerActivity = assessNetworkerActivity;
  this.classifyNetworkerStage = classifyNetworkerStage;
`, sandbox);

const opportunity = sandbox.assessOpportunityIntent;
assert.equal(opportunity('Cerco un lavoro extra', '', '').status, 'side_income');
assert.equal(opportunity('Cerco un progetto di business', '', '').status, 'business_seeking');
assert.equal(opportunity('Non cerco un lavoro extra', '', '').status, 'negated');
assert.equal(opportunity('Mi piacerebbe guadagnare di più', '', '').status, 'none',
  'Generic desire for more income must not be treated as an explicit job search');

const classify = sandbox.classifyProspectTarget;
assert.equal(classify('Mario Rossi | Nutrizionista', '', '', 'wellness_pro').segment, 'wellness_pro');
assert.equal(classify('Mario Rossi | Nutrizionista', '', '', 'wellness_pro').primary, 'Professionista coerente · interesse non dichiarato', 'A professional profile without explicit interest must not be labelled as a potential partner');
assert.equal(classify('Nutrizionisti Milano - elenco professionisti', '', '', 'wellness_pro').kind, 'unknown',
  'A generic directory title must not be promoted to an individual professional prospect');
assert.equal(classify('Mario Rossi | Founder', '', '', 'entrepreneur').segment, 'entrepreneur');
assert.equal(classify('Founder Italia - magazine', '', '', 'entrepreneur').kind, 'unknown',
  'A generic founder article/page title must not be promoted to an individual entrepreneur');
assert.equal(classify('Cerco un lavoro extra', '', '', 'side_income').segment, 'side_income');
assert.equal(classify('Cerco un nutrizionista', '', '', 'customers').kind, 'customer');
assert.equal(classify('Articolo sul network marketing', 'Il network marketing è un modello di vendita diretta', '', 'wellness_networker').kind, 'unknown',
  'An industry article must not be classified as an active networker');

const professionalActivity=sandbox.assessProfessionalActivity;
assert.equal(professionalActivity('','In passato lavoravo come nutrizionista. Attualmente ricevo su appuntamento.','').status,'segnali_temporali_misti',
  'Historical and current activity evidence must be flagged for manual review');
const networkerActivity=sandbox.assessNetworkerActivity;
assert.equal(networkerActivity('','Ho lasciato il network marketing. Ora sono un networker indipendente.','').status,'segnali_temporali_misti',
  'Conflicting historical and current networker statements must not be auto-classified as current');
assert.match(sandbox.classifyNetworkerStage('Ho lasciato il network marketing. Ora sono un networker indipendente.'),/segnali temporali discordanti/,
  'Networker stage must flag conflicting temporal evidence');
assert.equal(networkerActivity('','Sono un networker e lavoro nel network marketing.','').status,'dichiarazione_attivita_attuale');
assert.equal(networkerActivity('','Ho lasciato il network marketing e non collaboro più.','').status,'possibile_attivita_passata');



const fitStart=html.indexOf('function assessCommercialFit(');
const fitEnd=html.indexOf('function assessSourceQuality(',fitStart);
assert.ok(fitStart>=0&&fitEnd>fitStart,'Commercial-fit helper must be present and extractable');
const fitSandbox={};
vm.runInNewContext([
  extract('function assessCustomerIntent(', 'function assessOpportunityIntent('),
  extract('function assessOpportunityIntent(', 'function assessSearchEvidence('),
  html.slice(fitStart,fitEnd)
].join('\n')+';this.assessCommercialFit=assessCommercialFit;',fitSandbox);
const profileOnlyTarget={kind:'partner',segment:'health_wellness',confidence:'media',primary:'Professionista coerente · interesse non dichiarato'};
const profileOnlyFit=fitSandbox.assessCommercialFit(
 'Ilaria Di Lorenzo','Nutrizionista · professionista della salute e del benessere','',
 'health_wellness',profileOnlyTarget,{individual:true,score:85,entityType:'Possibile profilo individuale'},
 {emails:[],phones:[],whatsapp:[],socials:['https://www.linkedin.com/in/ilaria-di-lorenzo']}
);
assert.equal(profileOnlyFit.prospect_type,'profilo professionale');
assert.equal(profileOnlyFit.commercial_outcome,'generic_result');
assert.equal(profileOnlyFit.explicit_intent,'non dichiarato');
assert.equal(profileOnlyFit.priority_score,0,'A professional profile without explicit interest must not receive commercial priority');
const declaredPartnerFit=fitSandbox.assessCommercialFit(
 'Mario Rossi | Nutrizionista','Cerco collaborazioni professionali nel settore benessere','',
 'health_wellness',{...profileOnlyTarget,primary:'Potenziale partner'},
 {individual:true,score:85,entityType:'Possibile profilo individuale'},
 {emails:[],phones:[],whatsapp:[],socials:[]}
);
assert.equal(declaredPartnerFit.prospect_type,'partner');
assert.equal(declaredPartnerFit.commercial_outcome,'partner_potential');

const qualifyStart=html.indexOf('function qualifyCommercialProspect(');
const qualifyEnd=html.indexOf('function assessCommercialFit(',qualifyStart);
const qualifySandbox={safeUrl:value=>String(value||''),assessOpportunityIntent:fitSandbox.assessOpportunityIntent,assessCustomerIntent:fitSandbox.assessCustomerIntent};
vm.runInNewContext(html.slice(qualifyStart,qualifyEnd)+';this.qualifyCommercialProspect=qualifyCommercialProspect;',qualifySandbox);
const profileOnlyQualification=qualifySandbox.qualifyCommercialProspect(
 'Ilaria Di Lorenzo','Nutrizionista','', 'https://www.linkedin.com/in/ilaria-di-lorenzo',
 {emails:[],phones:[],whatsapp:[],socials:['https://www.linkedin.com/in/ilaria-di-lorenzo']},
 {individual:true,score:85,entityType:'Possibile profilo individuale'},profileOnlyTarget,{name:'Ilaria Di Lorenzo'}
);
assert.equal(profileOnlyQualification.status,'Profilo professionale coerente · interesse non dichiarato');
const contactOnlyQualification=qualifySandbox.qualifyCommercialProspect(
 'Ilaria Di Lorenzo','Nutrizionista','', 'https://www.linkedin.com/in/ilaria-di-lorenzo',
 {emails:['info@example.it'],phones:[],whatsapp:[],socials:[]},
 {individual:true,score:85,entityType:'Possibile profilo individuale'},profileOnlyTarget,{name:'Ilaria Di Lorenzo'}
);
assert.equal(contactOnlyQualification.status,'Profilo professionale con recapito pubblico · interesse non dichiarato');
console.log('NEXTWAY explicit commercial-interest gate: 6 additional checks passed.');

console.log('NEXTWAY prospect classification and activity-time contract: 16 checks passed.');
