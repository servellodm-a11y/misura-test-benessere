import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const inbox=await readFile(new URL("../nextway-social-inbox.js",import.meta.url),"utf8");
const setter=await readFile(new URL("../nextway-setter.js",import.meta.url),"utf8");
const html=await readFile(new URL("../nextway-ai.html",import.meta.url),"utf8");
const webhook=await readFile(new URL("../supabase/functions/nextway-meta-webhook/index.ts",import.meta.url),"utf8");

assert.match(inbox,/nextway_social_inbound_events/);
assert.match(inbox,/identityVerified/);
assert.match(inbox,/source_inbound_message_id/);
assert.match(inbox,/human_review_required:true/);
assert.match(inbox,/processing_status:"processed"/);
assert.match(setter,/loadInboundMessages/);
assert.match(setter,/Copia bozza per revisione/);
assert.match(setter,/Conferma invio manuale/);
assert.match(setter,/NEXTWAY non invierà alcun messaggio/);
assert.match(html,/nextway-social-inbox.js/);
assert.match(html,/nextway-meta-webhook-core.js/);
assert.match(webhook,/verifyMetaSignature/);
assert.match(webhook,/resolveReplyIntent/);
assert.match(webhook,/nextway_personal_profile/);
assert.match(webhook,/SUPABASE_SERVICE_ROLE_KEY/);
assert.match(webhook,/processing_status: "unmatched"/);
assert.doesNotMatch(inbox,/\.invoke\s*\(|nextway-meta-publish|nextway-linkedin-publish/i);
assert.doesNotMatch(webhook,/graph\.facebook\.com|messages\.send|sendMessage\s*\(/i);
console.log("NEXTWAY social inbox human-review contract: PASS");
