import assert from 'node:assert/strict';
import fs from 'node:fs';

const config = fs.readFileSync('nextway-public-config.js', 'utf8');
const cloud = fs.readFileSync('nextway-cloud.js', 'utf8');
const html = fs.readFileSync('nextway-ai.html', 'utf8');
const admin = fs.readFileSync('nextway-admin.html', 'utf8');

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

console.log('NEXTWAY public runtime config: PASS');

assert.ok(
  admin.indexOf('/nextway-public-config.js') < admin.indexOf('/nextway-cloud.js'),
  'La pagina amministrativa deve caricare la configurazione pubblica prima del client cloud.'
);
