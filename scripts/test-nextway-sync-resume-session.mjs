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
  [cloud.includes('if(syncResumeRunning)return'), 'concurrent resume attempts must be guarded']
];
for (const [condition, message] of checks) assert.ok(condition, message);
console.log('NEXTWAY restored-session sync resume: ' + checks.length + ' static assertions passed.');
