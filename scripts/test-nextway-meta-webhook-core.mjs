import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import core from "../supabase/functions/_shared/nextway-meta-webhook-core.js";

assert.equal(core.classifyIncomingMessage("Non contattarmi più").intent,"not_interested");
const parsed=core.parseMetaMessages({object:"page",entry:[{id:"page-1",messaging:[
  {sender:{id:"sender-1"},timestamp:1735380000000,message:{mid:"mid-1",text:"Mi interessa",attachments:[{type:"image",url:"https://private.example/file.jpg"}]}},
  {sender:{id:"sender-2"},message:{mid:"echo-1",text:"Echo",is_echo:true}},
  {sender:{id:"sender-3"},message:{text:"Senza ID messaggio"}}
]}]});
assert.equal(parsed.length,1);
assert.equal(parsed[0].accountId,"page-1");
assert.equal(parsed[0].senderId,"sender-1");
assert.equal(parsed[0].messageId,"mid-1");
assert.equal(parsed[0].payloadType,"text_with_attachment");
assert.deepEqual(parsed[0].attachments,[{type:"image"}]);
assert.ok(!JSON.stringify(parsed).includes("private.example"));
assert.deepEqual(core.parseMetaMessages({object:"page",entry:[]}),[]);

assert.equal(core.classifyIncomingMessage("Quanto costa?").intent,"price_objection");
assert.equal(core.classifyIncomingMessage("Come funziona tecnicamente?").intent,"technical_question");
assert.equal(core.classifyIncomingMessage("Mi interessa, parliamone").intent,"interest");
assert.equal(core.classifyIncomingMessage("Non ho tempo in questo periodo").intent,"objection_or_doubt");
assert.equal(core.classifyIncomingMessage("Ciao, grazie").intent,"general_reply");
assert.equal(core.classifyIncomingMessage("STOP").opt_out,true);
const calendly="https://calendly.com/mimmo_servello";
const firstInterest=core.resolveReplyIntent("Mi interessa, parliamone",false,calendly);
assert.equal(firstInterest.intent,"interest");
assert.ok(!firstInterest.draft_message.includes(calendly));
const qualified=core.resolveReplyIntent("Sì, mi interessa approfondire",true,calendly);
assert.equal(qualified.intent,"appointment_ready");
assert.equal(qualified.suggested_action,"offer_calendly_link");
assert.ok(qualified.draft_message.includes(calendly));
const directBooking=core.resolveReplyIntent("Mandami il link Calendly",false,calendly);
assert.equal(directBooking.intent,"appointment_ready");
const noLink=core.resolveReplyIntent("Mi interessa",true,"");
assert.equal(noLink.suggested_action,"calendly_link_not_configured");
assert.equal(core.resolveReplyIntent("Non contattarmi",true,calendly).opt_out,true);
const body='{"object":"page","entry":[]}';
const signature="sha256="+createHmac("sha256","test-secret").update(body).digest("hex");
assert.equal(await core.verifyMetaSignature(body,signature,"test-secret"),true);
assert.equal(await core.verifyMetaSignature(body,signature,"wrong-secret"),false);
assert.equal(await core.verifyMetaSignature(body+"x",signature,"test-secret"),false);
assert.equal(await core.verifyMetaSignature(body,"sha256=invalid","test-secret"),false);
assert.deepEqual(core.safeAttachmentMetadata([{type:"image",url:"https://private.example/a.jpg"},{type:"video"}]),[{type:"image"},{type:"video"}]);
console.log("NEXTWAY Meta webhook core: PASS");
