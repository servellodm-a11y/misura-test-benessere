import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync('nextway-workspace-commercial-config.js','utf8');
const sandbox={window:{}};
vm.runInNewContext(source,sandbox);
const api=sandbox.window.NEXTWAY_WORKSPACE_COMMERCIAL_CONFIG;
assert.equal(api.version,2);
assert.equal(api.segments.length,9);
const allModifiers=Object.fromEntries(api.segments.map(segment=>[segment,segment==='customers'?[['omega 3','BalanceTest']]:['termine '+segment]]));
const allQueries={
  it:Object.fromEntries(api.segments.map(segment=>[segment,[[segment,'query italiana '+segment]]])),
  en:Object.fromEntries(api.segments.map(segment=>[segment,[[segment,'english query '+segment]]]))
};
const baseCommercial={
  company:{id:'test-brand',name:'Test Brand',sector:['benessere','nutrizione'],positioning:'Configurazione test'},
  brand_terms:['zinzino','balancetest'],
  search_queries:allQueries,
  search_modifiers:allModifiers,
  consultant_channels:{general_website:{url:'https://example.com',label:'Sito generale'}},
  official_materials:{catalogue:{status:'da_caricare',source:'Catalogo ufficiale'}}
};
const valid=api.normalize({
  workspace_id:'ws-1',workspace_key:'zinzino-italia',workspace_name:'Zinzino Italia',
  partner_name:'Zinzino',market_country:'Italia',language_code:'it',
  commercial_config:baseCommercial
});
assert.equal(valid.id,'test-brand');
assert.equal(valid.name,'Test Brand');
assert.equal(valid.workspaceId,'ws-1');
assert.deepEqual([...valid.brandTerms],['zinzino','balancetest']);
assert.equal(valid.searchQueries.it.customers[0][1],'query italiana customers');
assert.equal(valid.searchQueries.en.customers[0][1],'english query customers');
assert.deepEqual([...valid.searchModifiers.customers[0]],['omega 3','BalanceTest']);
assert.equal(valid.consultantChannels.general_website.url,'https://example.com');
assert.equal(valid.officialMaterials.catalogue.status,'da_caricare');
assert.throws(()=>api.normalize({workspace_key:'vuoto',workspace_name:'Workspace vuoto',commercial_config:{}}),/Criteri commerciali mancanti/);
assert.throws(()=>api.normalize({workspace_name:'Senza ID',commercial_config:{company:{name:'Azienda'},search_modifiers:allModifiers,search_queries:allQueries}}),/identificativo/);
const incomplete={...baseCommercial,search_modifiers:{...allModifiers,wellness_pro:[]}};
assert.throws(()=>api.normalize({workspace_key:'incompleto',workspace_name:'Incompleto',commercial_config:incomplete}),/Criteri commerciali mancanti per: wellness_pro/);
const incompleteQueries={...baseCommercial,search_queries:{...allQueries,it:{...allQueries.it,side_income:[]}}};
assert.throws(()=>api.normalize({workspace_key:'query-incomplete',workspace_name:'Query incomplete',commercial_config:incompleteQueries}),/Query commerciali IT\/EN mancanti per: side_income/);
const unsafeChannel={...baseCommercial,consultant_channels:{bad:{url:'javascript:alert(1)'}}};
const badUrl=api.normalize({workspace_key:'brand-x',workspace_name:'Brand X',commercial_config:unsafeChannel});
assert.equal(Object.keys(badUrl.consultantChannels).length,0);

const seed=JSON.parse(fs.readFileSync('docs/companies/zinzino/workspace-commercial-settings.json','utf8'));
const commercialData=JSON.parse(fs.readFileSync('docs/companies/zinzino/commercial-base.v1.json','utf8'));
const integratedSeed={...seed,commercial_data:commercialData};
assert.throws(()=>api.normalize({workspace_key:'zinzino-italia',workspace_name:'Zinzino Italia',commercial_config:seed}),/Base commerciale Zinzino Cliente\/Partner obbligatoria/);
const seedWorkspace=api.normalize({
  workspace_id:'workspace-fixture',workspace_key:'zinzino-italia',workspace_name:'Zinzino Italia',
  partner_name:'Zinzino',market_country:'Italia',language_code:'it',commercial_config:integratedSeed
});
for(const segment of api.segments){
  assert.ok(seedWorkspace.searchModifiers[segment].length>0, 'Missing Zinzino modifiers: '+segment);
  assert.equal(seedWorkspace.searchQueries.it[segment].length,5,'Expected five Italian queries for '+segment);
  assert.equal(seedWorkspace.searchQueries.en[segment].length,5,'Expected five English queries for '+segment);
}
assert.equal(Object.keys(seedWorkspace.officialMaterials).length,5);
assert.equal(seedWorkspace.officialMaterials.product_catalogue.status,'preparato_non_importato');
assert.equal(seedWorkspace.officialMaterials.compensation_plan.status,'20_regole_calcoli_disabilitati');
assert.equal(seedWorkspace.officialMaterials.product_training.status,'parziale_documentazione_pubblica');
assert.equal(seedWorkspace.officialMaterials.compliance_guidelines.status,'policy_da_acquisire_guardrail_parziali');
assert.equal(seedWorkspace.officialMaterials.brand_presentation.status,'da_acquisire');
assert.ok(seedWorkspace.guardrails.some(rule=>rule.includes('ID BalanceTest')));
assert.ok(seedWorkspace.guardrails.some(rule=>rule.includes('Valore di Protezione')));
assert.ok(seedWorkspace.guardrails.some(rule=>rule.includes('promesse di reddito')));

// Commercial base is attached by the admin loader and stored in the same
// protected workspace commercial settings document.
const integrated=api.normalize({
  workspace_id:'workspace-fixture',workspace_key:'zinzino-italia',workspace_name:'Zinzino Italia',
  partner_name:'Zinzino',market_country:'Italia',language_code:'it',commercial_config:integratedSeed
});
assert.equal(integrated.commercialData.schema_version,1);
assert.equal(integrated.commercialData.customer.premier_kits.offers.length,35);
assert.equal(api.getOffer(integrated,'customer','balanceoil-kit-910330'),null,'Listing-only kit must not be offered as a validated commercial offer');
assert.equal(api.getOffer(integrated,'customer','gut-health-mini-kit-with-test-910858'),null,'Listing-only kit with no subscription must remain gated until detail validation');
assert.equal(api.getOffer(integrated,'customer','maternity-balanceoil-kit-910291').id,'maternity-balanceoil-kit-910291','Previously validated offers remain selectable');
assert.equal(api.getOffer(integrated,'customer','zinogene-kit-910533').credits_recurring_per_month,5);
assert.equal(api.getOffer(integrated,'customer','menoplex-kit-910808').recurring_amount_eur,20);
assert.equal(api.getOffer(integrated,'customer','berry-blast-kit-910754').prepaid_amount_eur,400);
assert.equal(api.getOffer(integrated,'customer','tropical-blast-kit-910758').credits_initial,6.5);
assert.equal(api.getOffer(integrated,'customer','skny-u-kit-910761').prepaid_credits,20);
assert.equal(api.getOffer(integrated,'customer','leanshake-kit-910237').recurring_amount_eur,116);
assert.equal(api.getOffer(integrated,'customer','leanshake-kit-x2-910637').credits_recurring_per_month,4);
assert.equal(api.getOffer(integrated,'customer','leanshake-challenge-kit-910324').prepaid_amount_eur,1253);
assert.equal(integrated.commercialData.partner.partner_kits.offers.length,14);
assert.equal(api.getOffer(integrated,'partner','ultimate-beauty-kit').premier_price_snapshot_eur,1198);
assert.equal(api.getOffer(integrated,'partner','health-protocol-kit').standard_price_snapshot_eur,1259);
assert.equal(api.getOffer(integrated,'partner','ultimate-practitioners-kit').refund_rule_status,'not_acquired_do_not_promise');
assert.equal(api.resolveAudience('customer'),'customer');
assert.equal(api.resolveAudience('partner'),'partner');
assert.equal(api.resolveAudience('cliente'),null,'Audience must be explicit, not guessed');
assert.ok(api.getAudienceCatalog(integrated,'customer').premier_kits);
assert.ok(api.getAudienceCatalog(integrated,'partner').partner_kits);
assert.equal(api.getOffer(integrated,'customer','viva-plus-kit-910277').recurring_amount_eur,31);
const discontinuedSeed=JSON.parse(JSON.stringify(integratedSeed));
discontinuedSeed.commercial_data.customer.premier_kits.offers.push({id:'retired-offer',name:'Retired offer',availability_status:'discontinued'});
const discontinuedConfig=api.normalize({workspace_key:'zinzino-italia',workspace_name:'Zinzino Italia',commercial_config:discontinuedSeed});
assert.equal(api.getOffer(discontinuedConfig,'customer','retired-offer'),null,'Discontinued offers must never be returned as selectable offers');
assert.equal(api.getOffer(integrated,'partner','basic-kit').standard_price_snapshot_eur,556);
assert.equal(api.getOffer(integrated,'customer','basic-kit'),null,'Partner offers must not leak into customer catalog');
assert.equal(api.getOffer(integrated,'partner','viva-plus-kit-910277'),null,'Customer offers must not leak into partner catalog');
assert.equal(api.canCalculateCompensation(integrated),false,'Unverified compensation plan must never calculate');
const otherBrand={...integratedSeed,commercial_data:{...commercialData,company:{...commercialData.company,id:'other-brand'}}};
assert.throws(()=>api.normalize({workspace_key:'zinzino-italia',workspace_name:'Zinzino Italia',commercial_config:otherBrand}),/brand diverso/);
const unsafeCompensation={...integratedSeed,commercial_data:{...commercialData,partner:{...commercialData.partner,compensation_plan:{...commercialData.partner.compensation_plan,calculations_enabled:true,rules:[{rate:99}]}}}};
assert.throws(()=>api.normalize({workspace_key:'zinzino-italia',workspace_name:'Zinzino Italia',commercial_config:unsafeCompensation}),/Calcoli compensi bloccati/);
const adminJs=fs.readFileSync('nextway-admin.js','utf8');
const adminHtml=fs.readFileSync('nextway-admin.html','utf8');
const adminFunction=fs.readFileSync('supabase/functions/nextway-workspace-admin/index.ts','utf8');
const integratedPayloadBytes=Buffer.byteLength(JSON.stringify(integratedSeed));
assert.ok(integratedPayloadBytes>100000,'Regression fixture must exceed the previous 100 KB request ceiling');
assert.match(adminHtml,/id="commercial-config-json" maxlength="250000"/,'Admin editor must accept the complete commercial seed');
assert.match(adminFunction,/const MAX_BODY_BYTES = 300_000;/,'Workspace admin endpoint must accept the complete commercial seed with JSON overhead');
assert.ok(adminJs.includes('commercial-base.v1.json'),'Admin must load the structured commercial data file');
assert.ok(adminJs.includes('seed.commercial_data = commercialData'),'Admin must attach the commercial base before save');
assert.ok(adminJs.includes('normalizer.normalize('),'Admin must validate the integrated commercial config before save');

const sql=fs.readFileSync('supabase/migrations/20261116140000_nextway_workspace_commercial_config.sql','utf8');
assert.match(sql,/security definer/i);
assert.match(sql,/set search_path = pg_catalog, public/i);
assert.match(sql,/auth\.uid\(\)/i);
assert.match(sql,/membership_status = 'active'/i);
assert.match(sql,/workspace_role = any/i);
assert.match(sql,/settings -> 'commercial'/i);
assert.match(sql,/grant execute on function public\.nextway_get_workspace_commercial_config\(uuid\) to authenticated/i);
assert.match(sql,/revoke all on function public\.nextway_get_workspace_commercial_config\(uuid\) from public, anon/i);
assert.doesNotMatch(sql,/\b(insert into|update public\.|delete from)\b/i);
const searchHtml=fs.readFileSync('nextway-motore-ricerca.html','utf8');
assert.ok(searchHtml.includes('<script src="/nextway-workspace-commercial-config.js"></script>'));
assert.ok(searchHtml.includes("async function loadWorkspaceCommercialConfig(supabaseClient,workspaceId)"));
assert.ok(searchHtml.includes("supabaseClient.rpc('nextway_get_workspace_commercial_config'"));
assert.ok(searchHtml.includes('activeCompany?.searchQueries?.it?.[seg]'));
assert.ok(searchHtml.includes('activeCompany?.searchQueries?.en?.[seg]'));
assert.ok(searchHtml.includes('activeCompany?.searchQueries?.it?.[seg]'),'Search generation must continue to use workspace-specific Italian commercial queries');
assert.ok(!searchHtml.includes('<script src="/nextway-company-config.js"></script>'));
console.log('NEXTWAY workspace commercial config: 25+ contract assertions passed.');


// Current Italian Customer Rewards terms and time-limited campaign safeguards
assert.equal(integrated.commercialData.customer.rewards.zinzcash.level_2.threshold_paid_orders_per_calendar_month,null);
assert.equal(integrated.commercialData.customer.rewards.zinzcash.level_2.historical_pdf_threshold_paid_orders_per_calendar_month,7);
assert.equal(integrated.commercialData.customer.rewards.zinzino4free.combined_monthly_subscription_credits_multiple,4);
assert.equal(integrated.commercialData.source_register.find(x=>x.id==='black_week_2026_it').status,'active_campaign_snapshot_not_permanent_catalog');
