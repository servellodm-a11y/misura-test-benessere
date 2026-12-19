import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [html, script] = await Promise.all([
  readFile(new URL("../nextway-ai.html", import.meta.url), "utf8"),
  readFile(new URL("../nextway-personal-branding.js", import.meta.url), "utf8")
]);

assert.match(html, /src="\/nextway-personal-branding\.js"/);
assert.match(html, /href="#nw-personal-branding"/);
assert.doesNotMatch(html, /href="\/nextway-personal-branding\.html"/);
assert.match(script, /nextway_personal_branding_settings/);
assert.match(script, /nextway_personal_branding_posts/);
assert.match(script, /\.eq\('owner_profile_id',s\.user\.id\)/);
assert.match(script, /nwb-editorial-confirm/);
assert.match(script, /Confermo che il contenuto è trasversale/);
assert.match(script, /blockedSocialTerms/);
assert.match(script, /benessere\|wellness\|prevenzione/);
assert.match(script, /zinzino/);
assert.match(script, /status:scheduledAt\?'scheduled':'draft'/);
assert.match(script, /NEXTWAY non pubblicherà automaticamente/);
assert.match(script, /Registra come pubblicato/);
assert.match(script, /window\.confirm\('Confermi di aver pubblicato personalmente/);
assert.match(script, /Facebook · Pagina gestita/);
assert.match(script, /nwb-identity-guide/);
assert.match(script, /#172A45/);
assert.match(script, /#2457D6/);
assert.match(script, /nwb-copy-visual-guide/);
assert.match(script, /nwb-copy-profile-guide/);
assert.match(script, /nwb-copy-page-guide/);
assert.match(script, /preservare il volto originale/);
assert.match(script, /FACEBOOK · PROFILO PERSONALE/);
assert.match(script, /FACEBOOK · PAGINA GESTITA/);
assert.match(script, /LINKEDIN · PROFILO PROFESSIONALE/);
assert.match(script, /INSTAGRAM · IDENTITÀ E RACCONTO VISIVO/);
assert.match(script, /nwb-copy-linkedin-guide/);
assert.match(script, /nwb-copy-instagram-guide/);
assert.match(script, /linkedin_profile_url/);
assert.match(script, /linkedin_about/);
assert.match(script, /instagram_profile_url/);
assert.match(script, /instagram_bio/);
assert.match(script, /nwb-format/);
assert.match(script, /instagram_carousel/);
assert.match(script, /linkedin_insight/);
assert.match(script, /function insertStructure/);
assert.match(script, /nwb-char-count/);
assert.match(script, /content_format:\$('nwb-format').value/);
assert.match(script, /content.length>limit/);
assert.match(script, /Formato: '\+row.content_format/);
assert.match(script, /Nessuna promessa di guadagno/);
assert.match(script, /nwb-preview-wrap/);
assert.match(script, /nwb-preview-copy/);
assert.match(script, /aspect-ratio:4\/5/);
assert.match(script, /addEventListener\('input',\(\)=>\{updatePreview\(\);formatGuidance\(\);\}\)/);
assert.match(script, /addEventListener\('change',\(\)=>\{const dest=/);
assert.doesNotMatch(script, /fetch\(|XMLHttpRequest|sendBeacon/);

console.log("NEXTWAY Personal Branding: separazione, persistenza cloud, filtro editoriale e pubblicazione manuale verificati.");
