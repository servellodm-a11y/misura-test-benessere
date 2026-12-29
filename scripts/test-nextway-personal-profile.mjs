import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const migration = readFileSync("supabase/migrations/20261214100000_nextway_personal_profile.sql", "utf8");
const extensionMigration = readFileSync("supabase/migrations/20261218100000_nextway_public_website_profile.sql", "utf8");
const contactsMigration = readFileSync("supabase/migrations/20261224100000_nextway_personal_profile_professional_contacts.sql", "utf8");
const cloud = readFileSync("nextway-cloud.js", "utf8");
const ui = readFileSync("nextway-profile.js", "utf8");
const page = readFileSync("area-profilo/index.html", "utf8");

const has = (source, fragment, message) => assert.ok(source.includes(fragment), message || "Missing expected source fragment: " + fragment);

has(migration, "create table if not exists public.nextway_personal_profile");
has(migration, "owner_profile_id uuid primary key references public.profiles(id) on delete cascade");
has(migration, "enable row level security");
has(migration, "owner_profile_id = (select auth.uid())");
has(migration, "public.nextway_is_profile_active()");
has(migration, "grant select, insert, update on public.nextway_personal_profile to authenticated");
has(extensionMigration, "add column if not exists website_url text not null");
has(extensionMigration, "https://misura-test-benessere.netlify.app/");
for (const field of ["professional_role", "professional_city", "professional_phone", "professional_whatsapp", "professional_bio"]) {
  has(contactsMigration, "add column if not exists " + field, "Missing database column migration for central profile field: " + field);
}
has(contactsMigration, "char_length(professional_phone) <= 40");
has(contactsMigration, "char_length(professional_whatsapp) <= 40");
has(contactsMigration, "non abilita invii automatici");
assert.ok(!/to anon|to public/i.test(migration), "Profile table must not be granted to anon or public");

has(cloud, "async function getNotifications(limit=50)");
has(cloud, "async function getPersonalProfile()");
has(cloud, "_exists:Boolean(data)");
has(cloud, "async function savePersonalProfile(input)");
has(cloud, "window.NEXTWAY_CLOUD={active,checkSetterConnection,prepareSetterDraft,getNotifications,markNotificationRead,markAllNotificationsRead,syncLead:syncSingleLead,getPersonalProfile,savePersonalProfile,");
has(cloud, "calendly.com/mimmo_servello");
has(cloud, "Inserisci un collegamento Calendly valido");
has(cloud, "Indirizzo email non valido");
has(cloud, "website_url:url('website_url')");
for (const field of ["professional_role", "professional_city", "professional_phone", "professional_whatsapp", "professional_bio"]) {
  has(cloud, field, "Missing central professional profile field: " + field);
}

for (const field of ["display_name", "public_email", "professional_role", "professional_city", "professional_phone", "professional_whatsapp", "professional_bio", "linkedin_url", "facebook_url", "instagram_url", "website_url", "calendly_url"]) {
  has(ui, field, "Missing profile field: " + field);
}
has(ui, "https://calendly.com/mimmo_servello");
has(ui, "Sito web pubblico");
has(ui, "Telefono professionale");
has(ui, "WhatsApp professionale");
has(ui, "Il telefono e WhatsApp sono conservati nel profilo privato");
has(ui, "non vengono pubblicati automaticamente né usati per inviare messaggi");
assert.ok(!/name=["'](?:phone|telephone|whatsapp_number)["']/i.test(ui), "Private generic phone fields must not be collected outside the explicitly professional fields");
has(ui, "window.NEXTWAY_CLOUD.savePersonalProfile");
has(ui, 'aria-live="polite"');
has(page, "nextway-profile.js");
has(page, 'src="/nextway-cloud.js"');
has(page, 'src="/nextway-profile.js"');

has(ui, "async function load({manual=false}={})");
has(ui, "Caricamento iniziale del profilo dal database centrale");
has(ui, "Profilo disponibile dal database centrale");
has(ui, "Nessun profilo centrale ancora salvato per questo account");
has(ui, "loadButton.addEventListener('click',()=>load({manual:true})");
has(ui, "Ricaricamento del profilo dal database centrale in corso");
has(ui, "Profilo ricaricato correttamente dal database centrale");
has(ui, "Ricaricamento non riuscito");
has(ui, "loadButton.disabled=true");
has(ui, "loadButton.disabled=false");
assert.ok(!ui.includes("Profilo aggiornato dal database centrale"), "Initial load must not display a manual reload confirmation");

console.log("NEXTWAY central personal profile, professional contacts privacy, Calendly integration and reload feedback: PASS");
