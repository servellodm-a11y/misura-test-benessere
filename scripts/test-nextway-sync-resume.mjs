import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source = readFileSync('nextway-cloud.js', 'utf8');
const occurrences = (value) => source.split(value).length - 1;

assert.equal(occurrences("function syncResumeKey(userId)"), 1,
  'resume checkpoints must be scoped to the authenticated user');
assert.equal(occurrences("function syncResumeFingerprint(x)"), 1,
  'resume must bind authorization to the exact prospect data previously approved');
const fingerprintStart = source.indexOf("function syncResumeFingerprint(x)");
const fingerprintEnd = source.indexOf("\n", fingerprintStart);
const fingerprint = source.slice(fingerprintStart, fingerprintEnd);
for (const field of ["x.is_test===true", "x.archived_at||''", "x.status||''", "x.category_manual_confirmed===true"]) {
  assert.ok(fingerprint.includes(field), "resume fingerprint must include " + field);
}
assert.ok(source.includes("records=rows.filter(x=>!isTechnicalTestLead(x)&&!x.archived_at&&!x._sync_conflict&&leadSyncReadiness(x)==='ready'"),
  'manual authorization must exclude archived and test records from the checkpoint');
assert.ok(source.includes("if(isTechnicalTestLead(x)||x.archived_at){skipped++;continue;}"),
  'cloud sync must skip test and archived records even if a stale checkpoint contains them');
assert.match(source, /async function syncLocal\(recordIds=null\)/,
  'sync must accept a bounded set of previously authorized record IDs');
assert.match(source, /selectedRows=Array\.isArray\(recordIds\)\?rows\.filter\(x=>recordIds\.includes\(x\.id\)\):rows/,
  'resume must not expand beyond the original record ID snapshot');
assert.ok(source.includes("records=rows.filter(x=>!isTechnicalTestLead(x)&&!x.archived_at&&!x._sync_conflict&&leadSyncReadiness(x)==='ready'&&((x._central_acquisition_pending&&x.cloud_id)||(x.name&&x.url&&x.source&&x.evidence)))"),
  'manual authorization must snapshot only already eligible, non-archived records with required source evidence');
const readinessAt = source.indexOf("const readiness=leadSyncReadiness(x);", source.indexOf("async function syncLocal(recordIds=null)"));
const centralRetryAt = source.indexOf("if(x._central_acquisition_pending&&x.cloud_id)", readinessAt);
assert.ok(readinessAt >= 0 && centralRetryAt > readinessAt,
  'identity, category and verification gates must be rechecked before central acquisition retry');
assert.match(source, /fingerprint:syncResumeFingerprint\(x\)/,
  'the checkpoint must store a fingerprint for every authorized record');
assert.match(source, /entry\.fingerprint===syncResumeFingerprint\(row\)/,
  'automatic resume must reject records changed since authorization');
assert.match(source, /async function resumePendingSync\(\)/,
  'a persisted interrupted batch must be resumable');
assert.match(source, /if\(!checkpoint\|\|checkpoint\.user_id!==s\.user\.id\|\|!Array\.isArray\(checkpoint\.records\)/,
  'resume must require a checkpoint belonging to the active user');
assert.match(source, /localStorage\.removeItem\(key\);say\('Ripresa completata/,
  'the checkpoint must be cleared only after successful completion');
assert.match(source, /Ripresa interrotta: checkpoint conservato per il prossimo accesso/,
  'an interrupted resume must preserve its checkpoint');
assert.equal(occurrences("await resumePendingSync()"), 2,
  'resume must run after explicit login and when an existing authenticated session is restored');
assert.match(source, /localStorage\.setItem\(syncResumeKey\(s\.user\.id\),JSON\.stringify\(\{user_id:s\.user\.id,created_at:new Date\(\)\.toISOString\(\),records\}\)\)/,
  'manual sync must persist an explicit authorization snapshot before processing');
assert.match(source, /Sincronizzazione autorizzata dall’utente/,
  'the UI must communicate that the batch originates from user authorization');
assert.equal(occurrences('if(result.failed||result.centralPending)'), 2,
  'manual sync and automatic resume must both preserve retryable checkpoints');
assert.match(source, /checkpoint resta conservato per un nuovo tentativo al prossimo accesso/,
  'retryable errors must remain available for the next authenticated session');

assert.equal(occurrences("if(syncButton)syncButton.disabled=true"), 2,
  'the sync button must be disabled during both manual sync and automatic resume');
assert.equal(occurrences("if(syncButton)syncButton.disabled=false"), 2,
  'the sync button must be re-enabled after both sync paths settle');

console.log('NEXTWAY authorized sync resume: 19 safety assertions passed.');
