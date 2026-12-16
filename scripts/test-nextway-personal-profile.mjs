import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const migration = readFileSync("supabase/migrations/20261214100000_nextway_personal_profile.sql", "utf8");
const extensionMigration = readFileSync("supabase/migrations/20261218100000_nextway_public_website_profile.sql", "utf8");
const professionalFieldsMigration = readFileSync("supabase/migrations/20261220100000_nextway_personal_profile_professional_fields.sql", "utf8");
const cloud = readFileSync("nextway-cloud.js", "utf8");
const ui = readFileSync("nextway-profile.js", "utf8");
const page = readFileSync("nextway-ai.html", "utf8");

const has = (source, fragment, message) => assert.ok(source.includes(fragment), message || "Missing expected source fragment: " + fragment);

has(migration, "create table if not exists public.nextway_personal_profile");
has(migration, "owner_profile_id uuid primary key references public.profiles(id) on delete cascade");
has(migration, "enable row level security");
has(migration, "owner_profile_id = (select auth.uid())");
has(migration, "public.nextway_is_profile_active()");
has(migration, "grant select, insert, update on public.nextway_personal_profile to authenticated");
has(extensionMigration, "add column if not exists website_url text not null");
has(extensionMigration, "https://misura-test-benessere.netlify.app/");
for (const field of ["professional_role", "organization_name", "professional_bio", "message_signature"]) {
  has(professionalFieldsMigration, "add column if not exists " + field, "Missing professional profile migration field: " + field);
  has(cloud, field, "Cloud profile adapter must read and write " + field);
  has(ui, field, "Profile form must expose " + field);
}
assert.ok(!/to anon|to public/i.test(migration), "Profile table must not be granted to anon or public");

has(cloud, "async function getPersonalProfile()");
has(cloud, "async function savePersonalProfile(input)");
has(cloud, "window.NEXTWAY_CLOUD={active,syncLead:syncSingleLead,getPersonalProfile,savePersonalProfile,");
has(cloud, "calendly.com/mimmo_servello");
has(cloud, "Inserisci un collegamento Calendly valido");
has(cloud, "Indirizzo email non valido");
has(cloud, "website_url:url('website_url')");

for (const field of ["display_name", "public_email", "linkedin_url", "facebook_url", "instagram_url", "website_url", "calendly_url"]) {
  has(ui, field, "Missing profile field: " + field);
}
has(ui, "https://calendly.com/mimmo_servello");
has(ui, "Sito web pubblico");
has(ui, "<strong>Telefono:</strong> non raccolto e non mostrato.");
has(ui, "<strong>WhatsApp:</strong> nessun numero o collegamento di chiamata pubblicato;");
assert.ok(!/name=["'](?:phone|telephone|whatsapp_number)["']/i.test(ui), "Personal profile must not collect phone or WhatsApp numbers");
has(ui, "window.NEXTWAY_CLOUD.savePersonalProfile");
has(ui, 'id="np-draft-preview"');
has(ui, 'id="np-include-bio"');
has(ui, 'id="np-generate-preview"');
has(ui, 'id="np-copy-preview"');
has(ui, "copyPreview.addEventListener('click'");
has(ui, "navigator.clipboard?.writeText");
has(ui, "document.execCommand('copy')");
has(ui, "copyPreview.disabled=!previewText.value");
has(ui, "catch(clipboardError)");
has(ui, 'id="np-preview-text"');
has(ui, "function generateProfilePreview()");
has(ui, "profilo centrale");
has(ui, "includeBio.checked&&bio");
has(ui, "Nessun Lead creato, nessuna attività registrata e nessun messaggio inviato.");
has(ui, 'aria-live="polite"');
has(page, "nextway-profile.js");
has(page, '{src:"/nextway-cloud.js"},{src:"/nextway-profile.js"}');
has(page, "const api=window.NEXTWAY_CLOUD");
has(page, "profile.message_signature");
has(page, "profile.professional_role");
has(page, "profile.organization_name");
has(page, "profile.professional_bio");
has(page, "identityInterest.checked");
has(page, "const identityGate=document.createElement('label')");
has(page, "const identityInterest=document.createElement('input')");
has(page, "identityGate.append(identityInterest,identityText)");
has(page, "const evidenceReviewComplete=String(lead.identity_check||'').toLowerCase()==='confirmed'&&Boolean(lead.verified_at)");
const verificationGateIndex=page.indexOf("const evidenceReviewComplete=String(lead.identity_check||'').toLowerCase()==='confirmed'&&Boolean(lead.verified_at)");
const audienceSelectionIndex=page.indexOf("const initialAudience=evidenceReviewComplete?");
assert.ok(verificationGateIndex>=0&&audienceSelectionIndex>verificationGateIndex,"Lead verification must be initialized before audience selection");
assert.equal((page.match(/const evidenceReviewComplete=/g)||[]).length,1,"Lead verification state must be declared exactly once");

has(page, "evidenceReviewComplete?resolveMessageAudience(approach.value,lead,raw,sourceContext):initialAudience");
has(page, "Lead non ancora verificato: la bozza resta generica");
has(page, "const professionalDescriptor=[profile.professional_role,profile.organization_name]");
has(page, "Nessun invio effettuato.");
has(cloud, "function isNextwayPreviewHost()");
has(cloud, "if(isTechnicalTestLead(r)&&!previewFixture)");
has(page, "NEXTWAY_PREVIEW_HOST&&x.is_test===true&&String(x.notes||'').includes('[NEXTWAY_MESSAGE_TEST_FIXTURE_V1]')");
has(page, "Seleziona manualmente il destinatario");
has(page, "if(!evidenceReviewComplete)audienceNote.textContent='Lead non verificato: seleziona manualmente il destinatario.");
has(page, "if(!['customer','professional','partner'].includes(mode))return ''");
has(page, "const previewMessageFixture=NEXTWAY_PREVIEW_HOST&&x.is_test===true");
has(page, 'id="resetLeadFilters"', "Lead archive must provide a visible reset-filters action");
has(page, 'id="leadFilterSummary"', "Lead archive must report how many records are visible after filters");
has(page, "function resetLeadFilterValues()", "Lead filters must be reset when the authenticated archive is activated");
has(page, "resetLeadFilterValues();draw();", "Account activation must clear stale filters before rendering the Lead archive");
has(page, "el('resetLeadFilters').addEventListener('click',resetLeadFilters)", "Users must be able to reveal all active Leads with one action");
has(page, "Visualizzati '+rows.length+' di '+matchingPool.length+' Lead", "Lead list must expose filtered and total result counts");

assert.ok(!page.includes("/functions/v1/nextway-ai-setter") && !page.includes("api.openai.com"), "Local profile-aware draft generation must not call a paid AI endpoint");

has(ui, "async function load({manual=false}={})");
has(ui, "Caricamento iniziale del profilo dal database centrale");
has(ui, "Profilo disponibile dal database centrale");
has(ui, "loadButton.addEventListener('click',()=>load({manual:true})");
has(ui, "Ricaricamento del profilo dal database centrale in corso");
has(ui, "Profilo ricaricato correttamente dal database centrale");
has(ui, "Ricaricamento non riuscito");
has(ui, "loadButton.disabled=true");
has(ui, "loadButton.disabled=false");
assert.ok(!ui.includes("Profilo aggiornato dal database centrale"), "Initial load must not display a manual reload confirmation");


has(page, 'id="leadRosterList"', "Lead archive must show a visible roster of active records independently of detail filters");
has(page, "const rosterList=el('leadRosterList')", "Active Lead roster must be populated from cloud-loaded records");
has(page, "open.href='#'+leadCardAnchorId(x.id)", "Active Lead roster must use native anchor navigation to each detailed record");
has(page, "open.addEventListener('click',event=>", "Opening a roster item must run an explicit navigation handler");
has(page, "resetLeadFilterValues();", "Roster navigation must clear filters before locating a Lead card");
has(page, "target.focus({preventScroll:true})", "Roster navigation must focus the matching detailed Lead card");
has(page, "target.scrollIntoView({behavior:'smooth',block:'center'})", "Roster navigation must scroll the matching detailed Lead card into view");
has(page, "a.id=leadCardAnchorId(x.id)", "Each detailed Lead card must expose a stable anchor target");
has(page, "a.tabIndex=-1", "Detailed Lead cards must be keyboard-focusable anchor targets");

has(page, "scroll-margin-top:24px", "Anchor navigation must leave the detailed Lead card visible below the page header");

has(cloud, "const previewFixture=isNextwayPreviewHost()&&r.is_test===true", "Preview fixtures must be identified separately from technical test records");
has(cloud, "if(previewFixture&&(!existing.is_test||!String(existing.notes||'').includes('[NEXTWAY_MESSAGE_TEST_FIXTURE_V1]')", "Stale local preview fixtures must be refreshed from canonical cloud records");

console.log("NEXTWAY personal profile, professional fields, owner-only RLS, contact privacy, Calendly integration, profile-aware local drafts and reload feedback: PASS");
