import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { extractPersonName, isLikelyPersonName } from '../supabase/functions/_shared/prospect-data-quality.mjs';

const html=fs.readFileSync('nextway-motore-ricerca.html','utf8');
const start=html.indexOf('const refinedItalianQueries=');
const end=html.indexOf('const refinedEnglishQueries=',start);
assert.ok(start>=0&&end>start,'Italian query packs must be extractable');
const enStart=end;
const enEnd=html.indexOf('const segmentGuidance=',enStart);
assert.ok(enEnd>enStart,'English query packs must be extractable');
const sandbox={};
vm.runInNewContext(html.slice(start,end)+'\n'+html.slice(enStart,enEnd)+';this.it=refinedItalianQueries;this.en=refinedEnglishQueries;',sandbox);
const required=['customers','wellness_pro','wellness_networker','new_networker','other_networker','entrepreneur','side_income','business_seeking','exnetworker'];
for(const segment of required){
  assert.ok(Array.isArray(sandbox.it[segment]),`Missing Italian query pack: ${segment}`);
  assert.equal(sandbox.it[segment].length,5,`Italian segment ${segment} must have five search variants`);
  assert.ok(Array.isArray(sandbox.en[segment]),`Missing English query pack: ${segment}`);
  assert.equal(sandbox.en[segment].length,5,`English segment ${segment} must have five search variants`);
  const labels=sandbox.it[segment].map(item=>item[0]);
  assert.equal(new Set(labels).size,5,`Italian labels must be distinct for ${segment}`);
}
for(const segment of ['side_income','business_seeking']){
  const text=sandbox.it[segment].map(item=>item[1]).join(' ').toLowerCase();
  assert.match(text,/cerco|valuto|voglio|vorrei/,`Intent-led Italian query language required for ${segment}`);
}
assert.ok(html.includes('Seleziona la query per la ricerca singola'),'The UI must label the selector as single-query mode');
assert.ok(html.includes('Esegui 5 ricerche per volta'),'The UI must also expose the explicit five-query batch mode');
assert.ok(html.includes('id="query-generation-status"'),'The UI must expose visible feedback for query generation');
assert.ok(html.includes("$('generate').addEventListener('click',()=>build(true));"),'The generate button must explicitly trigger query generation');
assert.ok(!html.includes("build();\\n</script>"),'Queries must not be pre-generated automatically on page load');
assert.ok(html.includes("if(!generated.length)throw new Error('Genera prima le query; non è stata avviata alcuna ricerca esterna.');"),'External search must not silently generate queries and proceed');
assert.ok(html.includes('canSearch=hasWorkspace&&hasQueries&&(integrated||hasCommercialConfig)'),'Integrated generic searches must be executable without company commercial configuration once queries are generated');
assert.ok(html.includes('generated.slice(0,5)')&&html.includes('queriesToRun.length>5'),'External search batches must stay capped at five queries while all seven lanes remain available.');
assert.ok(html.includes("if($('segment').value!=='integrated'&&!activeCompany)throw new Error('La ricerca di questo profilo richiede criteri commerciali configurati nel workspace.');"),'Non-integrated company profiles must continue to require workspace commercial configuration');

const planStart=html.indexOf('const integratedSearchPlan=');
const planEnd=html.indexOf('function build(',planStart);
assert.ok(planStart>=0&&planEnd>planStart,'Integrated search plan must be extractable');
const integratedSandbox={};
vm.runInNewContext(html.slice(planStart,planEnd)+';this.plan=integratedSearchPlan;',integratedSandbox);
const plan=integratedSandbox.plan;
assert.equal(plan.length,7,'Integrated mode must create seven independent search lanes');
assert.deepEqual(Array.from(plan.map(item=>item.segment_key)),['networkers','ex_networkers','entrepreneurs','health_wellness','career_transitions','company_change_signals','customers']);
assert.ok(plan.every(item=>item.it&&item.en&&item.label),'Every integrated lane needs Italian and English query text and a label');
assert.equal(plan.filter(item=>item.segment_key==='customers').length,1,'Customer research must remain a distinct lane');
assert.ok(html.includes("site:linkedin.com/in OR site:facebook.com OR site:instagram.com"),'All four collaborator lanes must cover LinkedIn, Facebook and Instagram');
assert.ok(html.includes('site:linkedin.com/groups')&&html.includes('site:reddit.com')&&html.includes('site:substack.com'),'Community lanes must include public groups, forums and blogs');
assert.ok(html.includes('value="communities"'),'The search UI must offer a dedicated public communities/blogs source filter');
assert.ok(html.includes('function getIntegratedCommunityLane(index)'),'A dedicated community-only lane must be available');
const communityStart=html.indexOf('function getIntegratedCommunityLane(index)');
const communityEnd=html.indexOf('const integratedSearchPlan=',communityStart);
assert.ok(communityStart>=0&&communityEnd>communityStart,'Community source strategy must be extractable');
const communitySandbox={};
vm.runInNewContext(html.slice(communityStart,communityEnd)+';this.getLane=getIntegratedCommunityLane;',communitySandbox);
const communityLane=communitySandbox.getLane(0);
assert.match(communityLane.scope,/site:facebook\.com\/groups/,'Community search must include public Facebook groups');
assert.match(communityLane.scope,/site:linkedin\.com\/groups/,'Community search must include public LinkedIn groups');
assert.match(communityLane.scope,/site:reddit\.com/,'Community search must include Reddit');
assert.match(communityLane.scope,/site:medium\.com.*site:wordpress\.com.*site:blogspot\.com.*site:substack\.com/,'Community search must include public blog platforms');
assert.match(communityLane.scope,/"forum".*"community".*"gruppo".*"blog"/,'Community search must include forums, communities, groups and blogs');
assert.ok(html.includes('Gruppi, community, forum e blog pubblici'),'The source filter must be visible to users');
assert.ok(html.includes('value="integrated"'),'Integrated mode must be selectable in the search UI');
assert.ok(html.includes('cache_segment_key:«integrated»'.replace('«',"'").replace('»',"'")),'Integrated searches must use a separate shared cache segment');
assert.ok(html.includes('const resultSegment=matchingQuery?.segment_key'),'Each result must retain its own segment classification');
assert.ok(html.includes('assessCommercialFit(item.title,item.snippet,pageContent,resultSegment'),'Commercial qualification must use the result-specific segment');

console.log('NEXTWAY prospect search coverage contract: integrated customer/partner lanes verified.');


const personCases = [
  {
    label: 'professional profile title',
    sources: [{ url: 'https://example.it/profilo', title: 'Ssa Sonia Cucci · Nutrizionista', snippet: 'Nutrizionista e consulente professionale' }],
    expected: 'Sonia Cucci',
  },
  {
    label: 'network marketing professional title',
    sources: [{ url: 'https://example.it/team', title: 'Alessandro Pennino - Network Marketing', snippet: 'Esperienza nella vendita diretta e formazione team' }],
    expected: 'Alessandro Pennino',
  },
  {
    label: 'LinkedIn public individual profile',
    sources: [{ url: 'https://www.linkedin.com/in/mario-rossi-123', title: 'Mario Rossi | LinkedIn', snippet: 'Current role: Team Leader' }],
    expected: 'Mario Rossi',
  },
  {
    label: 'organization title must not become a person',
    sources: [{ url: 'https://example.it/percorso', title: 'Percorso Alimentare · Nutrizione', snippet: 'Centro e servizi di nutrizione' }],
    expected: '',
  },
  {
    label: 'directory or article title must not become a person',
    sources: [{ url: 'https://example.it/articolo', title: 'Focus Finanza - Idee per una nuova attività', snippet: 'Guida e approfondimento imprenditoriale' }],
    expected: '',
  },
  {
    label: 'organization heading must not become a person',
    sources: [{ url: 'https://example.it/percorso', title: '# Percorso Alimentare', snippet: 'Centro e servizi di nutrizione' }],
    expected: '',
  },
  {
    label: 'person heading with professional context',
    sources: [{ url: 'https://example.it/profilo', title: '# Sonia Cucci', snippet: 'Nutrizionista e consulente professionale' }],
    expected: 'Sonia Cucci',
  },
];
for (const testCase of personCases) {
  assert.equal(extractPersonName(testCase.sources), testCase.expected, testCase.label);
}
assert.equal(isLikelyPersonName('Sonia Cucci'), true, 'A two-part personal name must remain valid');
assert.equal(isLikelyPersonName('Percorso Alimentare'), true, 'Name syntax alone is not proof of an individual; contextual extraction must reject organizations');

const laneStart = html.indexOf('function getIntegratedSearchLane(');
const laneEnd = html.indexOf('const integratedSearchPlan=', laneStart);
assert.ok(laneStart >= 0 && laneEnd > laneStart, 'Integrated source lanes must be explicit and testable');
const laneSandbox = {};
vm.runInNewContext(html.slice(laneStart, laneEnd) + ';this.getLane=getIntegratedSearchLane;', laneSandbox);
assert.match(laneSandbox.getLane(0).scope, /linkedin\.com\/in/, 'Active networkers should target individual professional profiles');
assert.match(laneSandbox.getLane(1).scope, /linkedin\.com\/in/, 'Former networker research should target individual professional profiles');
assert.match(laneSandbox.getLane(3).scope, /linkedin\.com\/in/, 'Professional research should target individual professional profiles');
assert.match(laneSandbox.getLane(5).scope, /facebook\.com.*reddit\.com/, 'Company-change research should include public communities');
assert.match(laneSandbox.getLane(6).scope, /facebook\.com.*reddit\.com/, 'Customer-intent research should target public communities');
assert.ok(html.includes('getIntegratedSearchLane(index)'), 'Integrated lanes must not all reuse the first source lane');
assert.match(plan[0].it, /team leader|gestione team/i, 'Active networker query must focus on team/leadership evidence');
assert.match(plan[1].it, /ex networker|ex incaricato|ex distributore/i, 'Former networker query must preserve former-networker discovery');
assert.match(plan[2].it, /cerco lavoro extra|seconda attività|progetto imprenditoriale/i, 'Entrepreneur and side-activity query must include explicit intent phrases');
assert.match(plan[3].it, /nutrizionista|personal trainer/i, 'Professional query must preserve relevant professional categories');
assert.match(plan[4].it, /nuovo percorso professionale|cambio lavoro|nuova collaborazione/i, 'Career transition query must be an independent lane');
assert.match(plan[5].it, /ho lasciato|non collaboro più|sto cambiando azienda/i, 'Company-change and restart signals must be an independent additive lane');
assert.match(plan[6].it, /cerco consigli|qualcuno può consigliarmi|cerco un professionista/i, 'Customer query must target explicit public requests');

assert.ok(html.includes('integratedSearchPlan.map((entry,index)=>{'), 'Integrated query generation must provide the lane index');
assert.ok(html.includes('getIntegratedSearchLane(index)'), 'The lane index must select the matching source strategy');
assert.ok(html.includes('· '+"'+dailyProspects.length+' risultati unici · '"), 'Daily summary must call all collected rows results, not people');
assert.ok(html.includes("organizationCount+' pagine aziendali/organizzazioni"), 'Daily summary must report organizations separately');
assert.ok(html.includes("directoryCount+' directory, articoli o annunci"), 'Daily summary must report non-person source pages separately');
assert.ok(html.includes("customerCount+' richieste clienti esplicite"), 'Daily summary must count explicit customer requests separately');
