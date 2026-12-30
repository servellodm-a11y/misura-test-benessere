import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import "../nextway-messaging.js";
import "../nextway-messaging-persistence.js";
import "../nextway-messaging-ui.js";
import "../nextway-messaging-crm.js";

const now = "2026-12-10T10:00:00.000Z";
const plan = globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, {
  now,
  actor_id: "10000000-0000-4000-8000-000000000001",
  workspace_id: "20000000-0000-4000-8000-000000000001",
  lead_id: "30000000-0000-4000-8000-000000000001",
  conversation_id: "40000000-0000-4000-8000-000000000001",
  channel: "email",
  legal_basis: "documented_permission",
  evidence_ref: "fixture:consent",
  first_message: "Primo contatto approvato",
  follow_ups: ["Follow-up 1", "", "Follow-up 3"],
  sequence_key: "ui-sequence-1"
});

assert.equal(globalThis.NEXTWAYMessagingUI.eventResultMessage(
  {status:"recorded",suppressed_jobs:3,suppressed_sequences:1,revoked_authorizations:1},"opt_out"
), "Richiesta di non essere più contattato registrata. Follow-up soppressi: 3; sequenze arrestate: 1; autorizzazioni revocate: 1.");
assert.equal(globalThis.NEXTWAYMessagingUI.eventResultMessage(
  {status:"recorded",suppressed_jobs:2,suppressed_sequences:1,revoked_authorizations:0},"reply"
), "Evento registrato. Follow-up soppressi: 2; sequenze arrestate: 1.");
assert.match(globalThis.NEXTWAYMessagingUI.eventResultMessage(
  {status:"recorded",suppressed_jobs:0,suppressed_sequences:0,revoked_authorizations:0},"bounce"
), /Nessun follow-up è stato soppresso automaticamente/);
assert.match(globalThis.NEXTWAYMessagingUI.eventResultMessage(
  {status:"duplicate"},"reply"
), /nessuna modifica ripetuta/);

assert.equal(plan.accepted, true);
assert.equal(plan.jobs.length, 3);
assert.equal(plan.workspace_id, "20000000-0000-4000-8000-000000000001");
assert.equal(plan.lead_id, "30000000-0000-4000-8000-000000000001");
assert.equal(plan.conversation_id, "40000000-0000-4000-8000-000000000001");
assert.equal(plan.sequence_key, "ui-sequence-1");
assert.equal(plan.provider_dispatch_enabled, false);

const authorizationWithExpiry = globalThis.NEXTWAYMessagingPersistence.validateAuthorization({
  workspace_id: "20000000-0000-4000-8000-000000000001",
  lead_id: "30000000-0000-4000-8000-000000000001",
  purpose: "direct_marketing",
  basis: "documented_permission",
  channels: ["email"],
  evidence_ref: "fixture:expiry",
  status: "approved",
  reviewed_at: now,
  expires_at: "2027-01-10T10:00:00.000Z"
});
assert.equal(authorizationWithExpiry.legal_basis, "documented_permission");
assert.equal(authorizationWithExpiry.valid_until, "2027-01-10T10:00:00.000Z");
assert.throws(() => globalThis.NEXTWAYMessagingPersistence.validateAuthorization({
  workspace_id: "20000000-0000-4000-8000-000000000001",
  lead_id: "30000000-0000-4000-8000-000000000001",
  purpose: "direct_marketing",
  legal_basis: "documented_permission",
  channels: ["email"],
  evidence_ref: "fixture:expiry",
  status: "approved",
  reviewed_at: now,
  valid_until: "not-a-date"
}), /authorization_valid_until_invalid/);

const multiChannel = globalThis.NEXTWAYMessagingUI.buildMultiChannelPlans(globalThis.NEXTWAYMessaging, {
  now,
  actor_id: "10000000-0000-4000-8000-000000000001",
  workspace_id: "20000000-0000-4000-8000-000000000001",
  lead_id: "30000000-0000-4000-8000-000000000001",
  legal_basis: "documented_permission",
  evidence_ref: "fixture:multi-channel-consent",
  targets: [
    {contact_id:"fb-contact-1",contact_type:"facebook",verification_status:"verified",approved:true,first_message:"Messaggio Facebook personalizzato"},
    {contact_id:"li-contact-1",contact_type:"linkedin",verification_status:"verified",approved:true,first_message:"Messaggio LinkedIn personalizzato"}
  ]
});
assert.equal(multiChannel.accepted, true);
assert.deepEqual(multiChannel.channels, ["facebook_messenger","linkedin"]);
assert.equal(multiChannel.plans.length, 2);
assert.notEqual(multiChannel.plans[0].jobs[0].body, multiChannel.plans[1].jobs[0].body);
assert.equal(multiChannel.plans[0].jobs[0].authorization.channels[0], "facebook_messenger");
assert.equal(multiChannel.plans[1].jobs[0].authorization.channels[0], "linkedin");
assert.equal(multiChannel.plans[0].contact_id, "fb-contact-1");
assert.equal(multiChannel.plans[1].contact_id, "li-contact-1");
assert.equal(multiChannel.plans[0].jobs[0].recipient_key, "fb-contact-1");
assert.equal(multiChannel.plans[1].jobs[0].recipient_key, "li-contact-1");
assert.equal(multiChannel.provider_dispatch_enabled, false);
assert.equal(multiChannel.plans.every(item => item.provider_dispatch_enabled === false), true);
assert.throws(() => globalThis.NEXTWAYMessagingUI.buildMultiChannelPlans(globalThis.NEXTWAYMessaging, {
  now, actor_id:"user",workspace_id:"workspace",lead_id:"lead",legal_basis:"basis",evidence_ref:"proof",
  targets:[{contact_id:"fb-1",contact_type:"facebook",verification_status:"unverified",approved:true,first_message:"Test"}]
}), /multichannel_target_must_be_verified_and_individually_approved/);
assert.throws(() => globalThis.NEXTWAYMessagingUI.buildMultiChannelPlans(globalThis.NEXTWAYMessaging, {
  now, actor_id:"user",workspace_id:"workspace",lead_id:"lead",legal_basis:"basis",evidence_ref:"proof",
  targets:[
    {contact_id:"fb-1",contact_type:"facebook",verification_status:"verified",approved:true,first_message:"A"},
    {contact_id:"fb-2",contact_type:"facebook",verification_status:"verified",approved:true,first_message:"B"}
  ]
}), /multichannel_duplicate_channel/);
assert.throws(() => globalThis.NEXTWAYMessagingUI.buildMultiChannelPlans(globalThis.NEXTWAYMessaging, {
  now, actor_id:"user",workspace_id:"workspace",lead_id:"lead",legal_basis:"basis",evidence_ref:"proof",
  targets:[{contact_id:"li-1",contact_type:"linkedin",verification_status:"verified",approved:false,first_message:"Test"}]
}), /multichannel_target_must_be_verified_and_individually_approved/);

assert.deepEqual(plan.jobs.map(job => job.sequence_step), [1, 2, 3]);
assert.deepEqual(plan.jobs.map(job => job.approval.approved_by), [
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000001",
  "10000000-0000-4000-8000-000000000001"
]);
assert.deepEqual(plan.jobs.map(job => job.approval.approved), [true, true, true]);
assert.deepEqual(plan.jobs.map(job => job.provider_dispatch_enabled), [false, false, false]);
assert.equal(plan.jobs[0].scheduled_at, "2026-12-10T10:01:00.000Z");
assert.equal(plan.jobs[1].scheduled_at, "2026-12-11T10:01:00.000Z");
assert.equal(plan.jobs[2].scheduled_at, "2026-12-17T10:01:00.000Z");

const persistedShape = globalThis.NEXTWAYMessagingPersistence.validateSequence(plan);
assert.equal(persistedShape.jobs.length, 3);
assert.equal(persistedShape.provider_dispatch_enabled, false);
assert.equal(persistedShape.jobs[2].sequence_step, 3);

const recoveredDraft = globalThis.NEXTWAYMessagingUI.buildRecoverableDraft([
  {id:"job-2",sequence_id:"seq-1",step:1,channel:"email",body:"Primo testo",status:"scheduled"},
  {id:"job-1",sequence_id:"seq-1",step:0,channel:"email",body:"Apertura",status:"paused"},
  {id:"job-3",sequence_id:"seq-1",step:2,channel:"email",body:"Non recuperare",status:"sent"},
  {id:"job-4",sequence_id:"seq-other",step:0,channel:"manual",body:"Altro Lead",status:"scheduled"}
], "seq-1");
assert.deepEqual(recoveredDraft, {channel:"email",messages:["Apertura","Primo testo"]});
const partialRecoveredDraft = globalThis.NEXTWAYMessagingUI.buildRecoverableDraft([
  {sequence_id:"seq-2",step:0,channel:"email",body:"Già inviato",status:"sent"},
  {sequence_id:"seq-2",step:1,channel:"email",body:"Follow-up 1",status:"scheduled"},
  {sequence_id:"seq-2",step:2,channel:"email",body:"Soppresso",status:"suppressed"},
  {sequence_id:"seq-2",step:3,channel:"email",body:"Follow-up 3",status:"paused"}
], "seq-2");
assert.deepEqual(partialRecoveredDraft, {channel:"email",messages:["","Follow-up 1","","Follow-up 3"]});
assert.deepEqual(globalThis.NEXTWAYMessagingUI.buildRecoverableDraft([], "missing"), {channel:"",messages:[]});

const retryInput = {
  now,
  actor_id: "10000000-0000-4000-8000-000000000001",
  workspace_id: "20000000-0000-4000-8000-000000000001",
  lead_id: "30000000-0000-4000-8000-000000000001",
  channel: "email",
  legal_basis: "documented_permission",
  evidence_ref: "fixture:consent",
  first_message: "Retry-safe first contact",
  follow_ups: ["Retry-safe follow-up"]
};
const retryA = globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, retryInput);
const retryB = globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, retryInput);
assert.equal(retryA.sequence_key, retryB.sequence_key);

assert.throws(() => globalThis.NEXTWAYMessagingUI.buildApprovedPlan(globalThis.NEXTWAYMessaging, {
  now, actor_id: "user", workspace_id: "workspace", lead_id: "lead", channel: "email",
  legal_basis: "documented_permission", evidence_ref: "proof", first_message: ""
}), /messaging_approval_fields_required/);


const followUpItems = globalThis.NEXTWAYMessagingCRM.listOpenFollowUps([
  {id:"later",subject:"Più avanti",next_action_at:"2026-12-15T10:00:00.000Z",next_action_status:"open"},
  {id:"past",subject:"Scaduto",next_action_at:"2026-12-09T10:00:00.000Z",next_action_status:"open"},
  {id:"closed",subject:"Chiuso",next_action_at:"2026-12-08T10:00:00.000Z",next_action_status:"done"},
  {id:"invalid",subject:"Data non valida",next_action_at:"non-data",next_action_status:"open"}
], Date.parse("2026-12-10T10:00:00.000Z"));
assert.deepEqual(followUpItems.map(item=>item.id), ["past","later"]);
assert.equal(followUpItems[0].follow_up_state, "overdue");
assert.equal(followUpItems[1].follow_up_state, "upcoming");

const followUpTimeline = globalThis.NEXTWAYMessagingCRM.buildTimeline({
  lead_id: "lead-followup",
  activities: [{
    id: "activity-followup",
    lead_id: "lead-followup",
    activity_type: "note",
    subject: "Contatto iniziale",
    details: "[Inserimento manuale · non verificato · Canale: email · Direzione: outbound] Sintesi professionale",
    occurred_at: now,
    next_action_at: "2026-12-12T10:00:00.000Z",
    next_action_status: "open"
  }]
}, [], {});
assert.equal(followUpTimeline.length, 1);
assert.equal(followUpTimeline[0].next_action_at, "2026-12-12T10:00:00.000Z");
assert.equal(followUpTimeline[0].next_action_status, "open");

const uiSource = await readFile(new URL("../nextway-messaging-ui.js", import.meta.url), "utf8");
const cloudSource = await readFile(new URL("../nextway-cloud.js", import.meta.url), "utf8");
assert.match(uiSource, /Storico conversazioni del Lead/);
assert.match(uiSource, /Centro comunicazioni/);
assert.match(uiSource, /nwm-inbox-grid/);
assert.match(uiSource, /id="nwm-queue"/, "persistent queue target must exist in the rendered inbox markup");
assert.match(uiSource, /right\.append\(cards\[1\],cards\[2\],cards\[6\],cards\[7\],cards\[8\]\)/, "persistent queue card must be mounted in an inbox column");
assert.match(uiSource, /Messaggi multicanale per questo Lead/);
assert.match(uiSource, /nwm-multichannel-contacts/);
assert.match(uiSource, /loadMultichannelContacts\(record\)/);
assert.match(uiSource, /verification_status==="verified"/);
assert.match(uiSource, /data-multichannel-approve/);
assert.match(uiSource, /Ho verificato l'autorizzazione per questo canale/);
assert.match(uiSource, /buildMultiChannelPlans\(planner/);
assert.match(uiSource, /Nessun messaggio è stato inviato/);

assert.match(uiSource, /nwm-conversation-list/);
assert.match(uiSource, /Apri scheda Lead/);
assert.match(uiSource, /\/nextway-ai\.html\?openLead=/);
assert.match(uiSource, /row\.append\(button\)/);
assert.match(uiSource, /nwm-contact-details/);
assert.match(uiSource, /Registra un'interazione o una chiamata/);
assert.match(uiSource, /nwm-next-action-date/);
assert.match(uiSource, /await cloud\.addLeadActivity\(leadId,\{[\s\S]*next_action_at:nextActionAt\}\)/);
assert.match(uiSource, /le registrazioni manuali restano non verificate/);
assert.match(uiSource, /Prossimo follow-up: /);
assert.match(uiSource, /activity\.next_action_status==="done"\?"Completato":"Aperto"/);
assert.match(uiSource, /Prossimo follow-up:/);
assert.match(uiSource, /nwm-followups/);
assert.match(uiSource, /Apri agenda completa/);
assert.match(uiSource, /agendaLink\.href="\/nextway-dashboard\.html"/);
assert.match(uiSource, /cloud\.setLeadActivityStatus\(item\.id,status\)/);
assert.match(cloudSource, /async function setLeadActivityStatus\(activityId,status\)/);
assert.match(cloudSource, /setLeadActivityStatus,getVerifiedLeadPublicEvidence/);
assert.doesNotMatch(uiSource, /from\("nextway_lead_activities"\)\.update\(\{next_action_status:status\}\)/);
assert.match(uiSource, /renderFollowUps\(record\)/);
assert.match(uiSource, /renderFollowUps\(null\);renderHistory\(null,null\)/);
assert.match(uiSource, /Nessun Lead selezionato/);
assert.match(uiSource, /SCADUTO/);
assert.match(uiSource, /Inserimento manuale · non verificato/);
assert.match(cloudSource, /nextway_lead_activities/);
assert.match(uiSource, /crm\.buildTimeline/);
assert.match(uiSource, /item\.source_label\|\|"Fonte non specificata"/);
assert.match(uiSource, /queueSnapshot\(\{workspace_id:record\.workspace_id,lead_id:record\.lead_id\}\)/);
assert.match(uiSource, /Nessun messaggio programmato per questo Lead/);
assert.match(uiSource, /Riprendi testi come bozza/);
assert.match(uiSource, /La sequenza originale resta invariata/);
assert.match(uiSource, /buildRecoverableDraft/);
assert.match(cloudSource, /next_action_status:status/);
assert.match(uiSource, /Completa/);
assert.match(uiSource, /Annulla/);
assert.match(uiSource, /Conversazioni escluse · motivazioni e verifiche/);
assert.match(uiSource, /function renderExcluded\(excludedRecords\)/);
assert.match(uiSource, /async function renderLifecycleAudit\(excludedRecords\)/);
assert.match(uiSource, /valid_until/);
assert.match(uiSource, /AUTORIZZAZIONE SCADUTA/);
assert.match(uiSource, /Valida fino al/);
assert.match(uiSource, /Scaduta il/);
assert.match(uiSource, /const expired=item\.status==="expired"/);
assert.match(uiSource, /lead_ineligible_queue_suppressed/);
assert.match(uiSource, /Storico arresti automatici della coda/);
assert.match(uiSource, /Identità del Lead non confermata/);
assert.match(uiSource, /Revisione manuale non completata/);
assert.match(uiSource, /const excludedRecords=records\.filter\(record=>record\.eligibility==="excluded"\);renderExcluded\(excludedRecords\);await renderLifecycleAudit\(excludedRecords\)/);
assert.match(uiSource, /const gmailApi=root\.NEXTWAYMessagingGmailReadOnly;[\s\S]*if\(!cloud/);
assert.match(uiSource, /Gmail · autorizzazione separata per invio approvato/);
assert.match(uiSource, /nwm-gmail-send-connect/);
assert.match(uiSource, /nextway-gmail-send-oauth-start/);
assert.match(uiSource, /gmail\.send/);
assert.match(uiSource, /connected_send_authorized/);
assert.match(uiSource, /L'invio NEXTWAY resta disabilitato/);
assert.match(uiSource, /window\.location\.assign\(parsed\.href\)/);
console.log("NEXTWAY messaging UI contract: PASS (43 assertions)");

const publicConfig = await readFile(new URL("../nextway-public-config.js", import.meta.url), "utf8");
const pageSource = await readFile(new URL("../nextway-ai.html", import.meta.url), "utf8");
const gmailActivityIdempotency = await readFile(new URL("../supabase/migrations/20261219120001_nextway_gmail_activity_source_idempotency.sql", import.meta.url), "utf8");
assert.ok(gmailActivityIdempotency.includes("on public.nextway_lead_activities (owner_profile_id, source_system, source_external_id)"));
assert.ok(cloudSource.includes("onConflict:'owner_profile_id,source_system,source_external_id'"));

assert.match(cloudSource, /async function addLeadActivity\(cloudId,activity\)/);
assert.match(cloudSource, /next_action_at:nextActionAt\?nextActionAt\.toISOString\(\):null,next_action_status:'open'/);
const previewConfig = publicConfig.match(/const preview=\{([\s\S]*?)\n \};/);
const productionConfig = publicConfig.match(/const production=\{([\s\S]*?)\n \};/);
assert.ok(previewConfig, "Preview runtime configuration must exist");
assert.ok(productionConfig, "Production runtime configuration must exist");
assert.match(previewConfig[1], /environment:'preview'/);
assert.match(previewConfig[1], /supabaseUrl:\"https:\/\/obqwbtlltxjfeirstsya\.supabase\.co\"/);
assert.match(previewConfig[1], /supabasePublishableKey:"sb_publishable_[A-Za-z0-9_-]+"/);
assert.match(previewConfig[1], /environment:'preview'/);
assert.match(productionConfig[1], /environment:'production'/);
assert.match(productionConfig[1], /supabaseUrl:"https:\/\/obqwbtlltxjfeirstsya\.supabase\.co"/);
assert.doesNotMatch(previewConfig[1], /kwpnigyjwjmiijaaatzr/);
assert.doesNotMatch(productionConfig[1], /kwpnigyjwjmiijaaatzr/);
assert.doesNotMatch(publicConfig, /(?:SERVICE_ROLE_KEY|CLIENT_SECRET|TOKEN_ENCRYPTION_KEY)/);
assert.match(publicConfig, /isNetlifyDeployPreview/);
assert.match(publicConfig, /deploy-preview-/);
assert.match(publicConfig, /host.endsWith\('\.misura-test-benessere\.pages\.dev'\)/);
assert.match(pageSource, /NEXTWAY_PREVIEW_HOST/);
assert.match(pageSource, /nwm-demo-inbox/);
assert.match(pageSource, /Anteprima grafica/);
assert.match(pageSource, /dati inventati/i);
assert.match(pageSource, /if\(!NEXTWAY_DEMO_MODE\)/);
assert.match(pageSource, /Recapiti pubblici · DA VERIFICARE/);
assert.match(pageSource, /profile\.profession_status==='conflicting_fields'\?'Ruolo da verificare':'Professione da verificare'/);
assert.match(pageSource, /Headline: '\+profile\.headline/);
assert.match(pageSource, /const publicContacts=item\.public_contacts/);
assert.match(pageSource, /contactGroups=\[\['Email',publicContacts\.emails\],\['Telefono',publicContacts\.phones\],\['WhatsApp',publicContacts\.whatsapp\],\['Profili social',publicContacts\.socials\]\]/);
assert.match(pageSource, /contactLine\.textContent=String\(label\)\+': '\+value\+' · DA VERIFICARE'/);
assert.match(pageSource, /row\.append\(title,meta,source,detail,contactsBlock,action\)/);
assert.match(pageSource, /Nessun recapito pubblico archiviato\./);

assert.match(cloudSource, /previewHost/);
assert.match(cloudSource, /if\(new URLSearchParams\(location\.search\)\.get\('nextway_demo'\)==='1'&&previewHost\)return/);
console.log("NEXTWAY safe preview contract: PASS (10 assertions)");

const personalBrandingSource = await readFile(new URL("../nextway-personal-branding.js", import.meta.url), "utf8");
const personalBrandingMigration = await readFile(new URL("../supabase/migrations/20261219180000_nextway_personal_branding_core.sql", import.meta.url), "utf8");
assert.doesNotMatch(pageSource, /nextway-personal-branding\.js/, "Lead workspace must remain independent from Personal Branding");
const personalBrandingPage = await readFile(new URL("../nextway-personal-branding.html", import.meta.url), "utf8");
assert.match(personalBrandingPage, /nextway-personal-branding\.js/);
assert.match(personalBrandingPage, /nextway-personal-branding-root/);
assert.match(personalBrandingSource, /NEXTWAY · Personal Branding/);
assert.match(personalBrandingSource, /Separato dai workspace e dalla gestione commerciale dei Lead/);
assert.match(personalBrandingSource, /facebook_personal/);
assert.match(personalBrandingSource, /facebook_page/);
assert.match(personalBrandingSource, /linkedin_personal/);
assert.match(personalBrandingSource, /Nessuna pubblicazione effettuata/);
assert.match(personalBrandingSource, /blockedSocialTerms/);
assert.match(personalBrandingSource, /Bozza bloccata/);
assert.match(personalBrandingMigration, /enable row level security/i);
assert.match(personalBrandingMigration, /owner_profile_id = auth\.uid\(\)/);
assert.match(personalBrandingMigration, /excluded_social_topics jsonb/);
assert.match(personalBrandingMigration, /nextway_personal_branding_posts/);
console.log("NEXTWAY Personal Branding separation contract: PASS (11 assertions)");


const officialCorsPaths = [
  "../supabase/functions/nextway-linkedin-oauth-status/index.ts",
  "../supabase/functions/nextway-linkedin-schedule/index.ts",
  "../supabase/functions/nextway-gmail-read/index.ts",
  "../supabase/functions/nextway-gmail-contacts/index.ts",
  "../supabase/functions/nextway-linkedin-oauth-start/index.ts",
  "../supabase/functions/nextway-gmail-oauth-start/index.ts"
];
for (const path of officialCorsPaths) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  assert.ok(source.includes('const officialOrigin = "https://misura-test-benessere.pages.dev";'));
  assert.match(source, /origin === officialOrigin/);
}
assert.match(uiSource, /Il calendario salva le bozze e le programmazioni nell'archivio ufficiale/);
assert.doesNotMatch(uiSource, /Autorizzazione Gmail per invio non attiva in TEST|Bozza salvata in TEST|calendario salva i post in TEST|calendario TEST/i);
assert.match(pageSource, /function formatProspectQuality/);
assert.match(pageSource, /notePriority/);

const setterSource = await readFile(new URL("../nextway-setter.js", import.meta.url), "utf8");
assert.match(setterSource, /let startupStage = 'authentication'/);
assert.match(setterSource, /startupStage = 'conversations'/);
assert.match(setterSource, /Account connesso, ma caricamento delle conversazioni non riuscito/);
assert.match(setterSource, /Connessione centrale non disponibile per AI Setter/);
assert.doesNotMatch(setterSource, /\.catch\(\(\) => \{\s*say\(pendingCreatedConversationId[\s\S]*?Accedi dalla sezione Connessione centrale per usare AI Setter/);
const loadConversationsSource = setterSource.slice(
  setterSource.indexOf('async function loadConversations()'),
  setterSource.indexOf('function clearDraftEditor')
);
assert.ok(loadConversationsSource.indexOf("const requestedConversationId =") >= 0);
assert.ok(loadConversationsSource.indexOf("const requestedConversationId =") < loadConversationsSource.indexOf("(data || []).filter"));
assert.equal((loadConversationsSource.match(/const requestedConversationId =/g) || []).length, 1);
console.log("NEXTWAY AI Setter startup diagnostics: PASS (8 assertions)");
