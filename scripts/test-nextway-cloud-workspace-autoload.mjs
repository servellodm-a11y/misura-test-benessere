import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const cloud = readFileSync('nextway-cloud.js', 'utf8');
const setter = readFileSync('nextway-setter.js', 'utf8');

assert.match(cloud, /async function pullCloud\(options=\{\}\)/,
  'cloud pull must support a no-reload mode for authenticated startup');
assert.match(cloud, /pullCloud\(\{reload:false\}\)/,
  'login and restored sessions must load the cloud archive before the CRM initializes');
assert.equal((cloud.match(/pullCloud\(\{reload:false\}\)/g) || []).length, 2,
  'both interactive login and restored sessions must load the cloud archive');
assert.match(cloud, /return result;\}/,
  'cloud pull must return import and refresh counts to the startup flow');
assert.match(cloud, /if\(archiveResult\.added\|\|archiveResult\.refreshed\)location\.reload\(\)/,
  'CRM must reload after new or refreshed cloud records are merged');
assert.match(cloud, /if\(existing\.local_dirty\)\{if\(!existing\.cloud_updated_at\)/,
  'local dirty records must remain protected during cloud pull');
assert.match(cloud, /Archivio locale non leggibile: caricamento cloud sospeso per evitare sovrascritture/,
  'a corrupt local archive must fail closed instead of being replaced by cloud data');
assert.match(cloud, /Le modifiche locali non sono state sovrascritte/,
  'the archive merge must report that local edits are preserved');

assert.match(setter, /else if \(workspaces\.length === 1\) \{\s*select\.value = workspaces\[0\]\.id;/,
  'the only active workspace must be selected automatically');
assert.match(setter, /workspaces\.length \? 'Seleziona il workspace operativo'/,
  'multiple workspaces must require an explicit operator choice');
assert.match(setter, /if \(selected && workspaces\.some\(workspace => workspace\.id === selected\)\)/,
  'a previously selected valid workspace must be preserved');

console.log('NEXTWAY cloud archive startup and Setter workspace selection: 11 assertions passed.');
