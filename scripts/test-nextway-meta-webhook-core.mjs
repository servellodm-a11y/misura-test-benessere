import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import core from "../supabase/functions/_shared/nextway-meta-webhook-core.js";

assert.equal(core.classifyIncomingMessage("Non contattarmi più").intent,"not_interested");
assert.equal(core.classifyIncomingMessage("Quanto costa?").intent,"price_objection");
assert.equal(core.classifyIncomingMessage("Come funziona tecnicamente?").intent,"technical_question");
assert.equal(core.classifyIncomingMessage("Mi interessa, parliamone").intent,"interest");
assert.equal(core.classifyIncomingMessage("Non ho tempo in questo periodo").intent,"objection_or_doubt");
assert.equal(core.classifyIncomingMessage("Ciao, grazie").intent,"general_reply");
assert.equal(core.classifyIncomingMessage("STOP").opt_out,true);
const body='{"object":"page","entry":[]}';
const signature="sha256="+createHmac("sha256","test-secret").update(body).digest("hex");
assert.equal(await core.verifyMetaSignature(body,signature,"test-secret"),true);
assert.equal(await core.verifyMetaSignature(body,signature,"wrong-secret"),false);
assert.equal(await core.verifyMetaSignature(body+"x",signature,"test-secret"),false);
assert.equal(await core.verifyMetaSignature(body,"sha256=invalid","test-secret"),false);
assert.deepEqual(core.safeAttachmentMetadata([{type:"image",url:"https://private.example/a.jpg"},{type:"video"}]),[{type:"image"},{type:"video"}]);
console.log("NEXTWAY Meta webhook core: PASS");
