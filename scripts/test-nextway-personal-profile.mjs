import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const migration = readFileSync("supabase/migrations/20261214100000_nextway_personal_profile.sql", "utf8");
const cloud = readFileSync("nextway-cloud.js", "utf8");
const ui = readFileSync("nextway-profile.js", "utf8");
const page = readFileSync("nextway-ai.html", "utf8");

assert.match(migration, /create table if not exists public\\.nextway_personal_profile/i);
assert.match(migration, /owner_profile_id uuid primary key references public\\.profiles\\(id\\) on delete cascade/i);
assert.match(migration, /enable row level security/i);
assert.match(migration, /owner_profile_id = \\(select auth\\.uid\\(\\)\\)/i);
assert.match(migration, /public\\.nextway_is_profile_active\\(\\)/i);
assert.match(migration, /grant select, insert, update on public\\.nextway_personal_profile to authenticated/i);
assert.doesNotMatch(migration, /to anon|to public/i);

assert.match(cloud, /async function getPersonalProfile\\(\\)/);
assert.match(cloud, /async function savePersonalProfile\\(input\\)/);
assert.match(cloud, /window\\.NEXTWAY_CLOUD=\\{active,getPersonalProfile,savePersonalProfile,/);
assert.match(cloud, /calendly\\.com\\/mimmo_servello/i);
assert.match(cloud, /Inserisci un collegamento Calendly valido/i);
assert.match(cloud, /Indirizzo email non valido/i);

for (const field of ["display_name", "public_email", "linkedin_url", "facebook_url", "instagram_url", "calendly_url"]) {
  assert.ok(ui.includes(field), "Missing profile field: " + field);
}
assert.match(ui, /https:\\/\\/calendly\\.com\\/mimmo_servello/);
assert.match(ui, /Nessun numero telefonico o WhatsApp è memorizzato/i);
assert.doesNotMatch(ui, /name=["'](?:phone|telephone|whatsapp_number)["']/i);
assert.match(ui, /window\\.NEXTWAY_CLOUD\\.savePersonalProfile/);
assert.match(ui, /aria-live=["']polite["']/);
assert.match(page, /nextway-profile\\.js/);
assert.match(page, /\\{src:"\\/nextway-cloud\\.js"\\},\\{src:"\\/nextway-profile\\.js"\\}/);

assert.match(ui, /Caricamento del profilo dal database centrale in corso/);
assert.match(ui, /Profilo aggiornato dal database centrale/);
assert.ok(ui.includes("loadButton.disabled=true"));
assert.ok(ui.includes("loadButton.disabled=false"));
assert.match(ui, /Caricamento non riuscito/);

console.log("NEXTWAY personal profile, owner-only RLS, contact privacy, Calendly integration and reload feedback: PASS");
