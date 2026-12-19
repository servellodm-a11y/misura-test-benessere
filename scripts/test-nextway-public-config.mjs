import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const config = fs.readFileSync('nextway-public-config.js', 'utf8');
const cloud = fs.readFileSync('nextway-cloud.js', 'utf8');
const html = fs.readFileSync('nextway-ai.html', 'utf8');
const admin = fs.readFileSync('nextway-admin.html', 'utf8');
const search = fs.readFileSync('nextway-ricerca.html', 'utf8');
const multiSearch = fs.readFileSync('nextway-motore-ricerca.html', 'utf8');

assert.match(config, /window\.NEXTWAY_PUBLIC_CONFIG/);
assert.match(config, /supabaseUrl:\s*"https:\/\/[a-z0-9-]+\.supabase\.co"/);
assert.match(config, /supabasePublishableKey:\s*"sb_publishable_[A-Za-z0-9_-]+"/);
assert.match(cloud, /publicConfig\.supabaseUrl/);
assert.match(cloud, /publicConfig\.supabasePublishableKey/);
assert.match(cloud, /function getConfig\(\).*publicConfig\.supabaseUrl/s);
assert.ok(
  html.indexOf('/nextway-public-config.js') < html.indexOf('/nextway-cloud.js'),
  'La configurazione pubblica deve essere caricata prima del client cloud.'
);


const supabaseScript = html.match(/<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2"[^>]*><\/script>/);
const cloudScript = html.match(/<script[^>]*src="\/nextway-cloud\.js"[^>]*><\/script>/);
assert.ok(supabaseScript, 'La libreria Supabase deve essere caricata nella pagina AI.');
assert.match(supabaseScript[0], /\bdefer\b/, 'Supabase deve usare defer per rispettare l’ordine dei client NEXTWAY.');
assert.doesNotMatch(supabaseScript[0], /\basync\b/, 'Supabase non deve usare async: può eseguire fuori ordine rispetto al client cloud.');
assert.ok(cloudScript && cloudScript[0].includes('defer'), 'Il client cloud deve essere differito.');
assert.ok(html.indexOf(supabaseScript[0]) < html.indexOf(cloudScript[0]), 'Supabase deve essere eseguito prima del client cloud.');


assert.ok(config.includes("host.endsWith('.misura-test-benessere.pages.dev')") && config.includes("host!=='misura-test-benessere.pages.dev'"), 'La Preview Cloudflare deve essere limitata al dominio del progetto.');
assert.match(config, /environment:'preview'/);
assert.ok(config.includes('isNetlifyDeployPreview=/^deploy-preview-'));
assert.match(config, /environment:'production'/);
function resolveRuntimeConfig(hostname) {
  const context = { window: { location: { hostname } } };
  vm.runInNewContext(config, context);
  return context.window.NEXTWAY_PUBLIC_CONFIG;
}
const previewConfig = resolveRuntimeConfig('fix-nextway-preview-isolation-mainline-20261211.misura-test-benessere.pages.dev');
assert.equal(previewConfig.environment, 'preview');
assert.equal(previewConfig.supabaseUrl, 'https://kwpnigyjwjmiijaaatzr.supabase.co');
assert.match(previewConfig.supabasePublishableKey, /^sb_publishable_[A-Za-z0-9_-]+$/);
const netlifyPreviewConfig = resolveRuntimeConfig('deploy-preview-100--misura-test-benessere.netlify.app');
assert.equal(netlifyPreviewConfig.environment, 'preview');
assert.equal(netlifyPreviewConfig.supabaseUrl, 'https://kwpnigyjwjmiijaaatzr.supabase.co');
assert.match(netlifyPreviewConfig.supabasePublishableKey, /^sb_publishable_[A-Za-z0-9_-]+$/);
const productionConfig = resolveRuntimeConfig('misura-test-benessere.netlify.app');
assert.equal(productionConfig.environment, 'production');
assert.equal(productionConfig.supabaseUrl, 'https://obqwbtlltxjfeirstsya.supabase.co');
assert.notEqual(previewConfig.supabaseUrl, productionConfig.supabaseUrl);
assert.notEqual(previewConfig.supabasePublishableKey, productionConfig.supabasePublishableKey);
const productionPagesConfig = resolveRuntimeConfig('misura-test-benessere.pages.dev');
assert.equal(productionPagesConfig.environment, 'production');
const unrelatedPagesConfig = resolveRuntimeConfig('unrelated-project.pages.dev');
assert.equal(unrelatedPagesConfig.environment, 'production');
assert.ok(cloud.includes('const isNetlifyDeployPreview=/^deploy-preview-'));
assert.ok(cloud.includes('const isIsolatedPreview=isCloudflarePreview||isNetlifyDeployPreview'));
assert.ok(cloud.includes('const cfg=isIsolatedPreview?{}:JSON.parse(localStorage.getItem(CFG)'), 'La Preview deve ignorare la configurazione salvata nel localStorage.');
assert.match(cloud, /publicConfig\.environment!=='preview'/);
assert.ok(cloud.includes("$('nw-url').readOnly=true"), 'La URL Supabase deve essere bloccata in Preview.');
assert.ok(cloud.includes("$('nw-key').readOnly=true"), 'La chiave Supabase deve essere bloccata in Preview.');
assert.ok(cloud.includes("$('nw-config').disabled=true"), 'La configurazione deve essere disabilitata in Preview.');
for (const [pageName, page] of [['Ricerca Lead', search], ['Motore multi-ricerca', multiSearch]]) {
  assert.ok(page.indexOf('/nextway-public-config.js') >= 0 && page.indexOf('/nextway-public-config.js') < page.indexOf('/nextway-cloud.js'),
    pageName + ' deve caricare la configurazione runtime prima del client cloud.');
}

console.log('NEXTWAY public runtime config: PASS');

assert.ok(
  admin.indexOf('/nextway-public-config.js') < admin.indexOf('/nextway-cloud.js'),
  'La pagina amministrativa deve caricare la configurazione pubblica prima del client cloud.'
);
