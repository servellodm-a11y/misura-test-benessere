import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

const cloud = readFileSync('nextway-cloud.js', 'utf8');
const payloadStart = cloud.indexOf('const CRM_LEAD_CATEGORIES=');
const payloadEnd = cloud.indexOf('async function resolveLeadConflict(', payloadStart);
assert.ok(payloadStart >= 0 && payloadEnd > payloadStart, 'CRM category and sync guards must exist');
const payloadSource = cloud.slice(payloadStart, payloadEnd).trim();
const helpers = new Function(`${payloadSource}; return {leadPayload,leadSyncReadiness,hasValidVerificationDate};`)();
const {leadPayload,leadSyncReadiness,hasValidVerificationDate}=helpers;
const fromCloudStart=cloud.indexOf('function fromCloud(r){');
const fromCloudEnd=cloud.indexOf('function canonicalMemoryUrl(',fromCloudStart);
assert.ok(fromCloudStart>=0&&fromCloudEnd>fromCloudStart,'fromCloud mapper must exist');
const fromCloudSource=cloud.slice(fromCloudStart,fromCloudEnd);
const fromCloud=new Function('isTechnicalTestLead','CRM_LEAD_CATEGORIES','hasValidVerificationDate',`${fromCloudSource}; return fromCloud;`)(()=>false,['potential_partner','final_customer','wellness_professional'],hasValidVerificationDate);
const restoredCloudLead=fromCloud({id:'cloud-1',display_name:'Lead sintetico',category:'potential_partner',identity_check:'confirmed',verified_at:'2026-12-11'});
assert.equal(restoredCloudLead.category_manual_confirmed,true,
  'a cloud Lead with a valid manually verified CRM category must restore its category confirmation locally');
const unverifiedCloudLead=fromCloud({id:'cloud-2',display_name:'Lead sintetico',category:'potential_partner',identity_check:'pending',verified_at:'2026-12-11'});
assert.equal(unverifiedCloudLead.category_manual_confirmed,false,
  'a cloud Lead without confirmed identity must not regain the manual category confirmation');
const researchCloudLead=fromCloud({id:'cloud-3',display_name:'Lead sintetico',category:'research_result',identity_check:'confirmed',verified_at:'2026-12-11'});
assert.equal(researchCloudLead.category_manual_confirmed,false,
  'research-only cloud records must never regain a CRM category confirmation');
const invalidDateCloudLead=fromCloud({id:'cloud-4',display_name:'Lead sintetico',category:'final_customer',identity_check:'confirmed',verified_at:'2026-02-31'});
assert.equal(invalidDateCloudLead.category_manual_confirmed,false,
  'calendar-invalid cloud verification dates must not restore category confirmation');
for (const category of ['potential_partner', 'final_customer', 'wellness_professional']) {
  assert.equal(leadPayload({ category }).category, category,
    `CRM sync must preserve the ${category} category`);
}
assert.equal(leadPayload({ category: 'research_result' }).category, null,
  'research-only results must never be mapped to a CRM partner category');
assert.equal(leadPayload({ category: 'unknown_category' }).category, null,
  'unknown categories must fail closed instead of becoming potential partners');
assert.equal(leadPayload({ qualification: 'Qualificato' }).qualification, 'Da approfondire',
  'qualified records must be sent to the database only as Da approfondire before the review RPC');
const baseLead={category:'potential_partner',qualification:'Da approfondire',identity_check:'pending',verified_at:'',fit:0,activity:0,presence:0,interest:0,approach:0,manual_review_confirmed:false};
assert.equal(leadSyncReadiness({...baseLead,category:'research_result'}),'category_requires_manual_review');
assert.equal(leadSyncReadiness(baseLead),'identity_verification_required',
  'a manually categorized prospect must remain local until identity and verification date are confirmed');
const verifiedLead={...baseLead,identity_check:'confirmed',verified_at:'2026-12-02',category_manual_confirmed:true};
assert.equal(leadSyncReadiness(verifiedLead),'ready',
  'a manually categorized and identity-confirmed prospect may sync before commercial qualification');
assert.equal(leadSyncReadiness({...verifiedLead,category_manual_confirmed:false}),'category_requires_manual_review',
  'an AI-suggested category must not satisfy the explicit manual category gate');
assert.equal(hasValidVerificationDate('2026-12-11'),true,'valid ISO verification dates must be recognized');
assert.equal(hasValidVerificationDate('2026-02-31'),false,'calendar-impossible dates must be rejected');
assert.equal(hasValidVerificationDate('11/12/2026'),false,'non-ISO dates must be rejected');
assert.equal(leadSyncReadiness({...verifiedLead,verified_at:'not-a-date'}),'identity_verification_required',
  'an invalid verification date must block CRM synchronization');
assert.equal(leadSyncReadiness({...verifiedLead,verified_at:'2026-02-31'}),'identity_verification_required',
  'a calendar-impossible date must block CRM synchronization');
const qualified={...verifiedLead,qualification:'Qualificato',fit:30,activity:10,presence:10,interest:5,approach:5,manual_review_confirmed:true};
assert.equal(leadSyncReadiness(qualified),'ready',
  'qualified sync requires identity, score >=50 and an explicit human-review confirmation');
assert.equal(leadSyncReadiness({...qualified,manual_review_confirmed:false}),'manual_review_required');
assert.equal(leadSyncReadiness({...qualified,identity_check:'pending'}),'identity_verification_required',
  'identity verification is a prerequisite and must fail before the commercial qualification review gate');
assert.equal(leadSyncReadiness({...qualified,fit:10,activity:0,presence:0,interest:0,approach:0}),'manual_review_required');

const syncStart = cloud.indexOf('async function syncLocal(recordIds=null)');
const syncEnd = cloud.indexOf('async function pullCloud()', syncStart);
assert.ok(syncStart >= 0 && syncEnd > syncStart, 'syncLocal and pullCloud must exist');
const sync = cloud.slice(syncStart, syncEnd);

assert.match(sync, /if\(x\._sync_conflict\)\{conflicts\+\+;continue;\}/,
  'unresolved conflicts must be excluded from automatic retries');
assert.match(sync, /if\(!x\._creation_request_id\)\{/,
  'a pending idempotency request must replay before duplicate reconciliation');
assert.match(sync, /await createLeadWithConversation\(c,s,x,payload,/,
  'new cloud Leads must be created through the joint Lead/conversation RPC');
assert.doesNotMatch(sync, /\.insert\(insertPayload\)/,
  'the ordinary sync path must not insert a Lead without its Setter conversation');
assert.match(sync, /\.eq\('owner_profile_id',s\.user\.id\)/,
  'duplicate reconciliation must be scoped to the authenticated owner');
assert.match(sync, /\.eq\('source_url',payload\.source_url\)/,
  'duplicate reconciliation must require the exact source URL');
assert.ok(sync.indexOf(".eq('source_url',payload.source_url)") < sync.indexOf("await createLeadWithConversation(c,s,x,payload"),
  'exact URL duplicate reconciliation must happen before creating a new Lead/conversation pair');
assert.match(sync, /existingMatches\?\.length/);
assert.match(sync, /existingMatches\.length===1/,
  'a duplicate may be linked only when exactly one matching cloud row exists');
assert.match(sync, /reason:'duplicate_import_match'/,
  'a linked import duplicate must enter the existing manual conflict workflow');
assert.match(sync, /x\.local_dirty=true/,
  'the imported local version must remain preserved until a user chooses');
assert.doesNotMatch(sync, /if\(error\)\{if\(error\.code==='23505'\)\{skipped\+\+;continue;\}/,
  'a duplicate must not be silently counted as skipped');

// Retry and conflict-safety checks: transient failures must leave local data dirty.
assert.match(sync, /if\(error\)\{failed\+\+;continue;\}/,
  'a failed cloud update must not mark the local record clean');
assert.match(sync, /if\(error\)\{failed\+\+;continue;\}if\(!data\)\{conflicts\+\+/,
  'optimistic update must detect a remote version change');
assert.match(sync, /\.eq\('updated_at',x\.cloud_updated_at\)/,
  'cloud updates must be guarded by the version previously read');
assert.match(sync, /localStorage\.setItem\(localArchiveKey\(s\.user\.id\),JSON\.stringify\(rows\)\)/,
  'the local archive state must be persisted after the sync pass');
assert.match(sync, /if\(needsManualReview\)\{const \{data:review,error:reviewError\}=await c\.rpc\('nextway_confirm_lead_manual_review'/,
  'manual review must be executed through the database RPC after the safe write');
assert.ok(sync.indexOf(".update(payload)") < sync.indexOf("rpc('nextway_confirm_lead_manual_review'"),
  'the safe unqualified update must precede the manual-review RPC');
assert.ok(sync.indexOf("createLeadWithConversation(c,s,x,payload") < sync.lastIndexOf("rpc('nextway_confirm_lead_manual_review'"),
  'joint Lead/conversation creation must precede the manual-review RPC');
assert.match(sync, /x\.manual_review_confirmed=false;x\.local_dirty=false/,
  'a local record may be marked clean only after the cloud operation and any required review succeed');

const pullStart = cloud.indexOf('async function pullCloud()');
const pullEnd = cloud.indexOf("$('nw-sync').onclick", pullStart);
assert.ok(pullStart >= 0 && pullEnd > pullStart, 'pullCloud must exist');
const pull = cloud.slice(pullStart, pullEnd);
assert.match(pull, /if\(existing\.local_dirty\).*?continue;/s,
  'cloud refresh must preserve dirty local records rather than overwrite them');
assert.match(pull, /existing\.cloud_updated_at!==r\.updated_at/,
  'cloud refresh must flag concurrent remote changes');
assert.match(pull, /if\(existing\.cloud_updated_at===r\.updated_at\)continue;/,
  'an unchanged cloud version must not be counted as refreshed or trigger a page reload');


const conflictStart = cloud.indexOf('async function resolveLeadConflict(');
const conflictEnd = cloud.indexOf('window.NEXTWAY_CLOUD=', conflictStart);
assert.ok(conflictStart >= 0 && conflictEnd > conflictStart,
  'resolveLeadConflict must exist');
const conflict = cloud.slice(conflictStart, conflictEnd);
assert.match(conflict, /requiresManualReview=localRecord\?\.qualification==='Qualificato'/,
  'conflict resolution must detect locally qualified records');
assert.match(conflict, /localRecord\.manual_review_confirmed!==true/,
  'conflict resolution must require explicit renewed human review');
assert.match(conflict, /requiresManualReview\?\{\.\.\.localRecord,qualification:'Da approfondire'\}:localRecord/,
  'conflict resolution must never send Qualified directly in its update payload');
assert.ok(conflict.indexOf(".update(leadPayload(safeRecord))") < conflict.indexOf("rpc('nextway_confirm_lead_manual_review'"),
  'manual-review RPC must run only after the safe conflict update succeeds');
assert.match(conflict, /reviewError.*?Il Lead resta "Da approfondire"/s,
  'failed manual review must leave the Lead safely unqualified and report the partial outcome');
assert.match(conflict, /record\.manual_review_confirmed=false/,
  'successful conflict resolution must clear the transient local review checkbox state');

console.log('NEXTWAY Lead sync contract: original checks plus 7 cloud-restoration regression assertions passed.');


const creationStart=cloud.indexOf('async function createLeadWithConversation(');
const creationEnd=cloud.indexOf('async function syncLocal(',creationStart);
assert.ok(creationStart>=0&&creationEnd>creationStart,'joint Lead/conversation creation helper must exist');
const creationSource=cloud.slice(creationStart,creationEnd);
const createLeadWithConversation=new Function('crypto',`${creationSource}; return createLeadWithConversation;`)(webcrypto);
const workspaceId='b4b79015-ea09-46f5-9d37-501bd3895cad';
const leadId='11111111-1111-4111-8111-111111111111';
const conversationId='22222222-2222-4222-8222-222222222222';
const createdAt='2026-12-12T09:00:00.000Z';
const savedAt='2026-12-12T09:00:01.000Z';
const rpcCalls=[];
let persisted=0;
let savedPayload=null;
const mockClient={
  async rpc(name,args){rpcCalls.push({name,args});return {data:{success:true,lead_id:leadId,conversation_id:conversationId},error:null};},
  from(table){
    assert.equal(table,'nextway_leads');
    return {
      select(){const query={eq(){return query;},async single(){return {data:{id:leadId,updated_at:createdAt},error:null};}};return query;},
      update(payload){savedPayload=payload;const query={eq(){return query;},select(){return {async maybeSingle(){return {data:{id:leadId,updated_at:savedAt,qualification:payload.qualification,manual_reviewed_at:null,manual_reviewed_by:null},error:null};}};}};return query;}
    };
  }
};
const mockRecord={workspace_id:workspaceId};
const mockPayload={workspace_id:workspaceId,display_name:'Lead fittizio di contratto',category:'potential_partner',source_name:'Fonte pubblica fittizia',source_url:'https://example.invalid/prospect',public_evidence:'Evidenza fittizia per test del contratto.',qualification:'Da approfondire'};
const persist=()=>{persisted++;};
const firstCreated=await createLeadWithConversation(mockClient,{},mockRecord,mockPayload,persist);
assert.equal(firstCreated.id,leadId);
assert.equal(mockRecord.cloud_id,leadId);
assert.equal(mockRecord.conversation_id,conversationId);
assert.equal(mockRecord.local_dirty,true);
assert.equal(savedPayload,mockPayload);
assert.equal(rpcCalls.length,1);
assert.equal(rpcCalls[0].name,'nextway_create_lead_with_conversation_idempotent_v2');
assert.match(rpcCalls[0].args.p_request_hash,/^[a-f0-9]{64}$/);
assert.equal(rpcCalls[0].args.p_workspace_id,workspaceId);
assert.equal(rpcCalls[0].args.p_channel,'manual');
const stableRequest={...rpcCalls[0].args};
await createLeadWithConversation(mockClient,{},mockRecord,mockPayload,persist);
assert.equal(rpcCalls.length,2,'a retry must replay the idempotent RPC rather than create a second Lead');
assert.deepEqual(rpcCalls[1].args,stableRequest,'retries must reuse the same request ID, hash, and creation arguments');
assert.ok(persisted>=2,'the idempotency key and returned conversation ID must be persisted');
await assert.rejects(
  ()=>createLeadWithConversation(mockClient,{},mockRecord,{...mockPayload,public_evidence:'Evidenza modificata.'},persist),
  /dati differenti/,
  'changed local data must not reuse an idempotency key with a different payload'
);
assert.equal(rpcCalls.length,2,'a changed payload must be blocked before a new RPC can create duplicates');

console.log('NEXTWAY joint Lead/conversation creation contract: 15 idempotency and persistence assertions passed.');
