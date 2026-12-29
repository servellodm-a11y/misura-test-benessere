(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.NEXTWAYMetaWebhookCore=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  function classifyIncomingMessage(value){
    const text=String(value??"").trim();
    const normalized=text.toLocaleLowerCase("it-IT");
    if(/\b(stop|basta|non contattarmi|non contattate|non sono interessat[oa]|non voglio ricevere|cancellami|rimuovimi|unsubscribe)\b/i.test(normalized)){
      return {intent:"not_interested",confidence:0.99,suggested_action:"close_and_suppress",draft_message:null,opt_out:true};
    }
    if(/\b(prezzo|prezzi|costo|costi|quanto costa|listino|pagare|investimento)\b/i.test(normalized)){
      return {intent:"price_objection",confidence:0.91,suggested_action:"verify_facts_then_offer_call",draft_message:"Grazie per avermelo chiesto. Preferisco darti informazioni economiche corrette e complete, senza indicarti cifre fuori contesto. Se vuoi, possiamo verificare insieme le opzioni effettivamente disponibili e chiarire ogni voce in una breve Zoom.",opt_out:false};
    }
    if(/\b(come funziona|dettagli tecnici|specifiche|tecnicamente|procedura|requisiti|tempi|quanto tempo)\b/i.test(normalized)){
      return {intent:"technical_question",confidence:0.88,suggested_action:"answer_only_verified_facts_then_offer_call",draft_message:"Grazie per la domanda. Voglio darti una risposta precisa, non una spiegazione approssimativa. Posso chiarire i punti verificati e, se il tuo caso richiede approfondimento, possiamo guardarli insieme in una breve Zoom. Qual è il punto che vuoi chiarire per primo?",opt_out:false};
    }
    if(/\b(non ho tempo|non fa per me|non mi interessa|sono già|sono gia|ho già|ho gia|non sono convinto|scettic)\b/i.test(normalized)){
      return {intent:"objection_or_doubt",confidence:0.84,suggested_action:"acknowledge_and_ask_one_question",draft_message:"Capisco, grazie per avermelo detto. Non voglio forzare una scelta. Per capire se ha senso continuare, posso chiederti qual è l'aspetto che oggi ti lascia più dubbioso?",opt_out:false};
    }
    if(/\b(interessat[oa]|mi interessa|approfondire|approfondiamo|curioso|curiosa|volentieri|parliamone|appuntamento|zoom|sentiamoci)\b/i.test(normalized)){
      return {intent:"interest",confidence:0.9,suggested_action:"ask_one_qualifying_question_then_offer_calendly",draft_message:"Grazie, volentieri. Per capire quale confronto possa esserti davvero utile, qual è il risultato professionale o il cambiamento che stai valutando in questo momento? In base alla tua risposta possiamo fissare una breve Zoom.",opt_out:false};
    }
    if(/\?|\b(info|informazioni|spiegami|raccontami|chiarimenti)\b/i.test(normalized)){
      return {intent:"question_or_doubt",confidence:0.68,suggested_action:"clarify_one_priority_then_offer_call",draft_message:"Grazie per il messaggio. Per non sommergerti di informazioni generiche, qual è la domanda più importante a cui vorresti una risposta? Ti darò indicazioni verificate e, se utile, potremo approfondire in Zoom.",opt_out:false};
    }
    return {intent:"general_reply",confidence:0.52,suggested_action:"acknowledge_and_qualify",draft_message:"Grazie per avermi risposto. Per capire come proseguire in modo utile, cosa ti ha incuriosito maggiormente del mio messaggio?",opt_out:false};
  }
  function resolveReplyIntent(value,hasSentQualificationQuestion,calendlyUrl){
    const base=classifyIncomingMessage(value);
    if(base.opt_out)return base;
    const text=String(value??"");
    const directBooking=/\b(vorrei prenotare|possiamo fissare|fissiamo|mandami il link|link calendly|prenotiamo|scegliere un orario|prenotare una zoom)\b/i.test(text);
    const ready=(base.intent==="interest"&&hasSentQualificationQuestion===true)||directBooking;
    if(!ready)return base;
    const url=String(calendlyUrl??"").trim();
    if(!/^https:\/\/calendly\.com\/[a-z0-9._/-]+$/i.test(url)||url.includes("..")){
      return {...base,suggested_action:"calendly_link_not_configured"};
    }
    return {
      intent:"appointment_ready",
      confidence:Math.max(base.confidence,0.9),
      suggested_action:"offer_calendly_link",
      draft_message:"Perfetto. Puoi scegliere il giorno e l'orario disponibili per la Zoom direttamente dal mio calendario: "+url+". Riceverai la conferma e i dettagli della prenotazione.",
      opt_out:false
    };
  }
  function parseMetaMessages(payload) {
    const events = [];
    if (!Array.isArray(payload.entry)) return events;
    for (const rawEntry of payload.entry) {
      if (!rawEntry || typeof rawEntry !== "object") continue;
      const entry = rawEntry;
      const accountId = typeof entry.id === "string" ? entry.id : "";
      if (!accountId || !Array.isArray(entry.messaging)) continue;
      for (const rawEvent of entry.messaging) {
        if (!rawEvent || typeof rawEvent !== "object") continue;
        const event = rawEvent;
        const message = event.message && typeof event.message === "object"
          ? event.message
          : null;
        const sender = event.sender && typeof event.sender === "object"
          ? event.sender
          : null;
        if (!message || !sender || message.is_echo === true) continue;
        const senderId = typeof sender.id === "string" ? sender.id : "";
        const messageId = typeof message.mid === "string" ? message.mid : "";
        if (!senderId || !messageId) continue;
        const text = typeof message.text === "string" ? message.text.slice(0, 8000) : "";
        const attachments = safeAttachmentMetadata(message.attachments);
        events.push({
          accountId,
          senderId,
          messageId,
          text,
          attachments,
          occurredAt: typeof event.timestamp === "number"
            ? new Date(event.timestamp).toISOString()
            : null,
          payloadType: attachments.length ? (text ? "text_with_attachment" : "attachment") : "text",
        });
      }
    }
    return events;
  }
  function hex(bytes){return Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");}
  async function verifyMetaSignature(rawBody,header,secret,cryptoApi){
    if(typeof rawBody!=="string"||typeof header!=="string"||!/^sha256=[a-f0-9]{64}$/i.test(header)||typeof secret!=="string"||!secret)return false;
    const api=cryptoApi||globalThis.crypto;
    if(!api?.subtle||typeof TextEncoder==="undefined")return false;
    try{
      const key=await api.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
      const digest=new Uint8Array(await api.subtle.sign("HMAC",key,new TextEncoder().encode(rawBody)));
      const expected=hex(digest),actual=header.slice(7).toLowerCase();
      let mismatch=0;
      for(let i=0;i<expected.length;i++)mismatch|=expected.charCodeAt(i)^actual.charCodeAt(i);
      return mismatch===0;
    }catch{return false;}
  }
  function safeAttachmentMetadata(attachments){
    if(!Array.isArray(attachments))return [];
    return attachments.slice(0,8).map(item=>({type:String(item?.type||"unknown").slice(0,32)}));
  }
  return Object.freeze({classifyIncomingMessage,parseMetaMessages,resolveReplyIntent,verifyMetaSignature,safeAttachmentMetadata});
});
