import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const html = readFileSync('nextway-motore-ricerca.html', 'utf8');
const lookupStart = html.indexOf("let centralLookupFailed=false,centralArchiveFailed=false;");
const archiveStart = html.indexOf("action:'archive_prospects'");
const autoCaptureStart = html.indexOf("if(!centralLookupFailed&&!centralArchiveFailed&&dailyProspects.length)");
const autoCaptureEnd = html.indexOf("dailyProspects.sort((a,b)=>(Number(a.crm_activity", autoCaptureStart);

assert.ok(lookupStart >= 0, 'central lookup and archive failure states must be explicit');
assert.ok(archiveStart > lookupStart, 'workspace identity lookup must precede central archive persistence');
assert.ok(autoCaptureStart > archiveStart, 'automatic local capture must run only after central lookup and archive persistence');
assert.ok(autoCaptureEnd > autoCaptureStart, 'automatic capture block must finish before the commercial agenda is built');

const autoCapture = html.slice(autoCaptureStart, autoCaptureEnd);
assert.match(autoCapture, /!centralLookupFailed&&!centralArchiveFailed/,
  'automatic capture must be blocked if either central check or archive persistence fails');
assert.match(autoCapture, /bulkCapture\.click\(\)/,
  'eligible results must use the existing reviewed local-capture handler');
assert.match(autoCapture, /nessun Lead inviato al CRM/i,
  'the automatic flow must explicitly preserve the CRM boundary');
assert.doesNotMatch(autoCapture, /syncLocalArchive|syncLeadToCloud|createLead/,
  'automatic capture must not synchronize or create CRM Leads');

assert.match(html, /centralArchiveFailed=true/,
  'central archive failures must set the fail-closed guard');
assert.match(html, /record\.archive_status==='ignored'/,
  'previously excluded identities must remain blocked from automatic capture');
assert.match(html, /Escluso in precedenza/,
  'the UI must explain why previously excluded identities are blocked');
assert.match(html, /Acquisizione automatica locale/,
  'the UI must report the result of automatic local capture');

console.log('NEXTWAY automatic prospect capture: 12 safety assertions passed.');
