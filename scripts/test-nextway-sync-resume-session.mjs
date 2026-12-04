import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const cloud = readFileSync('nextway-cloud.js', 'utf8');
const listenerStart = cloud.indexOf('client.auth.onAuthStateChange');
const listenerEnd = cloud.indexOf('authListenerBound=true;', listenerStart);
assert.ok(listenerStart >= 0 && listenerEnd > listenerStart, 'Supabase auth listener must exist');
const listener = cloud.slice(listenerStart, listenerEnd);
const checks = [
  [listener.includes("event==='INITIAL_SESSION'&&session"), 'restored authenticated sessions must trigger resume'],
  [listener.includes('queueMicrotask(()=>{resumePendingSync()'), 'resume must run after the auth callback returns'],
  [listener.includes("resumePendingSync().catch(error=>say('Ripresa automatica non riuscita: '+error.message))"), 'resume failures must be surfaced without losing the session'],
  [cloud.includes('if(!checkpoint||checkpoint.user_id!==s.user.id'), 'resume must remain scoped to the checkpoint owner'],
  [cloud.includes('entry.fingerprint===syncResumeFingerprint(row)'), 'resume must exclude changed records'],
  [cloud.includes('localStorage.removeItem(key);say(\'Ripresa completata.'), 'checkpoint must clear only after a completed resume'],
  [cloud.includes('if(result.failed||result.centralPending)'), 'partial or pending sync must retain the checkpoint'],
  [cloud.includes("$('nw-login').onclick=async()=>") && cloud.includes('await resumePendingSync();'), 'interactive login must continue to support resume'],
  [cloud.includes('if(syncResumeRunning)return'), 'concurrent resume attempts must be guarded'],
  [cloud.includes("x.is_test===true,x.archived_at||'',x.status||'',x.category_manual_confirmed===true"), 'checkpoint fingerprint must include test, archive, status and manual category state'],
  [cloud.includes('if(isTechnicalTestLead(x)||x.archived_at){skipped++;continue;}'), 'archived and test records must never be written during sync or resume'],
  [cloud.includes("rows.filter(x=>!isTechnicalTestLead(x)&&!x.archived_at&&!x._sync_conflict"), 'new sync checkpoints must exclude archived records'],
  [(() => { const start = cloud.indexOf('async function resumePendingSync(){'); const active = cloud.indexOf('const {s}=await active()', start); const lock = cloud.indexOf('syncResumeRunning=true', start); return start >= 0 && lock > start && lock < active; })(), 'resume lock must be acquired synchronously before the first await']
];
for (const [condition, message] of checks) assert.ok(condition, message);
console.log('NEXTWAY restored-session sync resume: ' + checks.length + ' static assertions passed.');
