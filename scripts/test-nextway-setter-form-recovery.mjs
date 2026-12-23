import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const setter = readFileSync("nextway-setter.js", "utf8");

assert.match(setter, /let pendingCreatedLeadPayload = null;/,
  "created Lead payload must remain available while generation is pending");
assert.match(setter, /payload_json: pendingCreatedLeadPayload \? JSON\.stringify\(pendingCreatedLeadPayload\) : ''/,
  "pending conversation context must persist the original Lead form payload");
assert.match(setter, /function restoreLeadCreatePayload\(payload\)/,
  "the complete Lead form must be restorable");
assert.match(setter, /async function restorePendingCreatedLeadFromCloud\(\)/,
  "legacy pending conversations without a saved payload must recover the Lead from Supabase");
assert.match(setter, /\.eq\('id', pendingCreatedConversationId\)/,
  "cloud recovery must target the existing conversation, not create another one");
assert.match(setter, /pendingCreatedLeadPayload = \{ \.\.\.values \};/,
  "the original creation payload must be retained after the idempotent RPC succeeds");

const createSuccess = setter.match(/pendingCreatedConversationId = result\.conversation_id;([\s\S]*?)await generateDraft\(pendingCreatedConversationId, pendingCreatedGoal\);/);
assert.ok(createSuccess, "successful creation must proceed to draft generation");
assert.doesNotMatch(createSuccess[1], /form\.reset\(\)/,
  "the form must not be cleared before draft generation succeeds");

assert.match(setter, /await generateDraft\(pendingCreatedConversationId, pendingCreatedGoal\);\s*clearPendingCreate\(\);\s*form\.reset\(\);/,
  "the form may be cleared only after successful generation");
assert.match(setter, /if \(!pendingCreatedLeadPayload\)\s*\{\s*try \{ await restorePendingCreatedLeadFromCloud\(\); \}/,
  "a reload must recover the Lead fields when only the old conversation ID is in session storage");
assert.match(setter, /Riprova generazione sulla conversazione creata/,
  "the retry action must clearly identify that it reuses the existing conversation");

console.log("NEXTWAY AI Setter form recovery after generation failure: PASS");

assert.match(setter, /<textarea id="nwst-draft"[^>]*disabled[^>]*>/,
  "AI Setter draft must be editable only after generation");
assert.match(setter, /originalDraft = payload\\.message/,
  "the generated AI text must be retained as the immutable original draft");
assert.match(setter, /originalDraft = row\\.original_content \\|\\| row\\.content \\|\\| ''/,
  "the saved original AI text must be restored when reopening a conversation");
assert.match(setter, /addEventListener\('input', \(\) => \{\s*lastDraft = \$\('nwst-draft'\)\.value;/,
  "manual edits must update the text used by the copy action");
assert.match(setter, /navigator\.clipboard\.writeText\(editedDraft\)/,
  "copy action must use the personalized draft, not the original AI text");
assert.match(setter, /Ripristina bozza originale/,
  "the user must be able to restore the original AI suggestion");
