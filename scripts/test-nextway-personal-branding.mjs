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
assert.doesNotMatch(script, /fetch\(|XMLHttpRequest|sendBeacon/);

console.log("NEXTWAY Personal Branding: separazione, persistenza cloud, filtro editoriale e pubblicazione manuale verificati.");
