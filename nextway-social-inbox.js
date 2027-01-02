(function(){
  "use strict";
  function init(){
    if(document.getElementById("nw-social-inbox")||window.NEXTWAY_DEMO_MODE)return;
    const anchor=document.getElementById("nw-setter")||document.getElementById("nw-cloud");
    if(!anchor||!window.NEXTWAY_CLOUD||!window.NEXTWAYMetaWebhookCore)return;
    const panel=document.createElement("section");
    panel.id="nw-social-inbox";
    panel.style.cssText="max-width:1160px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033";
    panel.innerHTML=`
      <style>
        #nw-social-inbox .nws-card{background:#fff;border:1px solid #dce4ef;border-radius:12px;padding:16px;margin:10px 0}
        #nw-social-inbox .nws-muted{font-size:12px;color:#657187;line-height:1.55}
        #nw-social-inbox .nws-event{border:1px solid #dce4ef;border-radius:10px;padding:12px;margin:10px 0}
        #nw-social-inbox select,#nw-social-inbox textarea{display:block;width:100%;padding:10px;border:1px solid #ccd5e2;border-radius:8px;margin:8px 0;font:inherit;box-sizing:border-box}
        #nw-social-inbox button{border:0;border-radius:8px;padding:10px 13px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:6px 6px 6px 0}
        #nw-social-inbox button.secondary{background:#edf1f8;color:#263650}
        #nw-social-inbox button:disabled{opacity:.55;cursor:not-allowed}
        #nw-social-inbox input[type=checkbox]{margin-right:8px}
        #nw-social-inbox .nws-status{background:#f4f7fb;padding:10px;border-radius:8px;white-space:pre-wrap;margin-top:10px}
      </style>
      <div class="nws-card">
        <h3 style="margin-top:0">Inbox social · gestione contatti</h3>
        <p class="nws-muted">I messaggi degli account professionali collegati e non associati a un Lead vengono conservati in una coda separata per 30 giorni. La coda può includere anche messaggi personali: decidi tu cosa ignorare e cosa acquisire. Nessun Lead o risposta viene creato automaticamente.</p>
        <h4>Facebook personale e LinkedIn · inserimento manuale</h4>
        <p class="nws-muted">Per questi due canali NEXTWAY non legge automaticamente la casella privata. Copia qui il messaggio ricevuto: entrerà nella stessa coda e potrai ignorarlo o convertirlo manualmente in Lead.</p>
        <select id="nws-manual-channel" aria-label="Canale del messaggio"><option value="facebook_personal">Facebook personale</option><option value="linkedin">LinkedIn</option></select>
        <input id="nws-manual-name" type="text" maxlength="120" placeholder="Nome della persona" aria-label="Nome della persona" style="display:block;width:100%;padding:10px;border:1px solid #ccd5e2;border-radius:8px;margin:8px 0;font:inherit;box-sizing:border-box">
        <input id="nws-manual-profile" type="url" placeholder="URL del profilo social (https://…)" aria-label="URL del profilo social" style="display:block;width:100%;padding:10px;border:1px solid #ccd5e2;border-radius:8px;margin:8px 0;font:inherit;box-sizing:border-box">
        <textarea id="nws-manual-message" rows="3" maxlength="10000" placeholder="Incolla il messaggio ricevuto" aria-label="Messaggio ricevuto"></textarea>
        <button id="nws-manual-add" type="button">Aggiungi alla coda contatti</button>
        <h4>Nuovi contatti · da valutare</h4><div id="nws-new-events">Caricamento nuovi contatti…</div><hr style="border:0;border-top:1px solid #e3e8f0;margin:16px 0"><h4>Messaggi di Lead già esistenti</h4>
        <button id="nws-refresh" class="secondary" type="button">Aggiorna messaggi in attesa</button>
        <div id="nws-events">Caricamento inbox…</div>
        <p id="nws-status" class="nws-status" role="status" aria-live="polite">In attesa di accesso all'account NEXTWAY ufficiale.</p>
      </div>`;
    if(anchor.id==="nw-setter")anchor.insertAdjacentElement("afterend",panel);else anchor.insertAdjacentElement("afterend",panel);
    const $=id=>panel.querySelector("#"+id);
    $("nws-manual-add").addEventListener("click",addManualContact);
    let active=null,assets=[],conversations=[];
    const core=window.NEXTWAYMetaWebhookCore;
    function status(message){$("nws-status").textContent=message;}
    function getLeadName(row){const lead=Array.isArray(row.lead)?row.lead[0]:row.lead;return lead?.display_name||"Lead senza nome";}
    async function load(){
      try{
        active=await window.NEXTWAY_CLOUD.active();
        if(!active?.c||!active?.s?.user)throw new Error("Accedi a NEXTWAY con il tuo account NEXTWAY ufficiale.");
        const owner=active.s.user.id;
        const {error:expiryError}=await active.c.rpc("nextway_expire_social_contact_queue");
        if(expiryError)throw expiryError;
        const [eventResult,newContactResult,assetResult,conversationResult]=await Promise.all([
          active.c.from("nextway_social_inbound_events").select("id,provider,provider_account_id,provider_conversation_id,provider_message_id,sender_display_name,sender_external_id,message_content,payload_type,attachment_metadata,occurred_at,received_at").eq("owner_profile_id",owner).eq("processing_status","unmatched").order("received_at",{ascending:false}).limit(50),
          active.c.from("nextway_social_inbound_events").select("id,provider_account_id,provider_conversation_id,provider_message_id,message_content,payload_type,attachment_metadata,occurred_at,received_at").eq("owner_profile_id",owner).eq("processing_status","new_contact_pending").order("received_at",{ascending:false}).limit(50),
          active.c.from("nextway_meta_assets_public").select("external_id,name,asset_type").eq("owner_profile_id",owner),
          active.c.from("nextway_setter_conversations").select("id,lead_id,channel,status,objective,lead:nextway_leads(display_name)").eq("owner_profile_id",owner).in("channel",["facebook","instagram"]).order("created_at",{ascending:false}).limit(100)
        ]);
        if(eventResult.error)throw eventResult.error;
        if(newContactResult.error)throw newContactResult.error;
        if(assetResult.error)throw assetResult.error;
        if(conversationResult.error)throw conversationResult.error;
        assets=assetResult.data||[];conversations=conversationResult.data||[];
        renderNewContacts(newContactResult.data||[]);
        renderEvents(eventResult.data||[]);
        status("Inbox aggiornata. Nuovi contatti in attesa: "+(newContactResult.data||[]).length+".");
      }catch(error){status("Caricamento non riuscito: "+(error.message||"errore"));}
    }
    function getChannel(event){
      if(event.provider==="manual_linkedin")return "linkedin";
      if(event.provider==="manual_facebook_personal")return "facebook";
      const asset=assets.find(x=>x.external_id===event.provider_account_id);
      return asset
        ? (String(asset.asset_type||"").toLowerCase().includes("instagram")?"instagram":"facebook")
        : "instagram";
    }
    async function addManualContact(){
      const channel=$("nws-manual-channel").value;
      const displayName=$("nws-manual-name").value.trim();
      const profileUrl=$("nws-manual-profile").value.trim();
      const message=$("nws-manual-message").value.trim();
      if(displayName.length<2){status("Inserisci il nome della persona.");return;}
      try{const parsed=new URL(profileUrl);if(parsed.protocol!=="https:")throw new Error("Inserisci un URL HTTPS del profilo.");}
      catch(error){status(error.message||"Inserisci un URL valido del profilo.");return;}
      if(!message){status("Incolla il messaggio ricevuto.");return;}
      const button=$("nws-manual-add");button.disabled=true;
      try{
        const {data,error}=await active.c.rpc("nextway_add_manual_social_contact",{
          p_channel:channel,p_display_name:displayName,p_profile_url:profileUrl,p_message:message
        });
        if(error)throw error;
        $("nws-manual-message").value="";
        const label=channel==="linkedin"?"LinkedIn":"Facebook personale";
        if(data?.status==="processed"){
          status("Messaggio aggiunto alla conversazione AI Setter del Lead già collegato. Nessuna risposta inviata.");
        }else{
          status("Messaggio di "+label+" aggiunto alla coda separata. Nessun Lead creato.");
        }
        await load();
      }catch(error){status("Inserimento non completato: "+(error.message||"errore"));}
      finally{button.disabled=false;}
    }
    function renderNewContacts(events){
      const host=$("nws-new-events");host.replaceChildren();
      if(!events.length){host.textContent="Nessun nuovo contatto in attesa.";return;}
      for(const event of events){
        const channel=getChannel(event);
        const asset=assets.find(x=>x.external_id===event.provider_account_id);
        const card=document.createElement("article");card.className="nws-event";
        const title=document.createElement("strong");title.textContent=(event.sender_display_name||asset?.name||(channel==="instagram"?"Instagram professionale":channel==="linkedin"?"LinkedIn":"Pagina Facebook"))+" · "+(event.provider==="manual_linkedin"?"LinkedIn · inserimento manuale":event.provider==="manual_facebook_personal"?"Facebook personale · inserimento manuale":channel==="instagram"?"Instagram Direct":"Facebook Messenger");
        const meta=document.createElement("p");meta.className="nws-muted";meta.textContent="Mittente ID: "+event.provider_conversation_id+" · Ricevuto: "+new Date(event.occurred_at||event.received_at).toLocaleString("it-IT")+" · Scadenza dopo 30 giorni; pulizia al successivo accesso o evento webhook";
        const message=document.createElement("p");message.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere";message.textContent=event.message_content||"Messaggio con allegato non testuale.";
        const name=document.createElement("input");name.type="text";name.maxLength=120;name.value=event.sender_display_name||"";name.placeholder="Nome da assegnare al contatto";name.setAttribute("aria-label","Nome del nuovo contatto");name.style.cssText="display:block;width:100%;padding:10px;border:1px solid #ccd5e2;border-radius:8px;margin:8px 0;font:inherit";
        const profile=document.createElement("input");profile.type="url";profile.value=event.provider==="manual_linkedin"||event.provider==="manual_facebook_personal"?(event.sender_external_id||""):"";profile.placeholder="URL del profilo social (https://…)";profile.setAttribute("aria-label","URL del profilo social");profile.style.cssText=name.style.cssText;
        const category=document.createElement("select");category.setAttribute("aria-label","Categoria del Lead");
        category.add(new Option("Potenziale Partner","potential_partner"));category.add(new Option("Cliente finale","final_customer"));category.add(new Option("Professionista wellness","wellness_professional"));
        const convert=document.createElement("button");convert.type="button";convert.textContent="Crea Lead e collega conversazione";
        convert.addEventListener("click",()=>convertNewContact(event,name.value,profile.value,category.value,convert));
        const discard=document.createElement("button");discard.type="button";discard.className="secondary";discard.textContent="Ignora ed elimina";
        discard.addEventListener("click",()=>discardNewContact(event,discard));
        const note=document.createElement("p");note.className="nws-muted";note.textContent="La conversione crea il Lead soltanto dopo la tua conferma. Il messaggio iniziale viene trasferito nella conversazione AI Setter, senza generare bozze o inviare risposte.";
        card.append(title,meta,message,name,profile,category,convert,discard,note);host.append(card);
      }
    }
    async function convertNewContact(event,displayName,profileUrl,category,button){
      const trimmedName=String(displayName||"").trim(),trimmedUrl=String(profileUrl||"").trim();
      if(trimmedName.length<2){status("Inserisci il nome del contatto.");return;}
      try{const parsed=new URL(trimmedUrl);if(parsed.protocol!=="https:")throw new Error("Usa un URL HTTPS del profilo social.");}
      catch(error){status(error.message||"Inserisci un URL valido del profilo social.");return;}
      if(!confirm("Confermi la creazione manuale del Lead "+trimmedName+" e il collegamento della conversazione? Nessuna risposta sarà inviata."))return;
      button.disabled=true;
      try{
        const {data,error}=await active.c.rpc("nextway_convert_social_contact_to_lead",{
          p_event_id:event.id,p_display_name:trimmedName,p_profile_url:trimmedUrl,p_category:category
        });
        if(error)throw error;
        status("Lead creato manualmente e conversazione collegata. Nessuna risposta inviata.");
        await load();
        const setter=document.getElementById("nwst-conversation");
        if(setter&&data?.conversation_id){setter.value=data.conversation_id;setter.dispatchEvent(new Event("change"));}
      }catch(error){status("Conversione non completata: "+(error.message||"errore"));button.disabled=false;}
    }
    async function discardNewContact(event,button){
      if(!confirm("Eliminare definitivamente questo messaggio dalla coda NEXTWAY?"))return;
      button.disabled=true;
      try{
        const {data,error}=await active.c.rpc("nextway_discard_social_contact",{p_event_id:event.id});
        if(error)throw error;
        if(data!==true)throw new Error("Il messaggio non è più disponibile nella coda.");
        status("Messaggio eliminato dalla coda.");
        await load();
      }catch(error){status("Eliminazione non completata: "+(error.message||"errore"));button.disabled=false;}
    }
    function renderEvents(events){
      const host=$("nws-events");host.replaceChildren();
      if(!events.length){host.textContent="Nessun messaggio in attesa da Lead già esistenti. I messaggi dei nuovi contatti sono visibili nella coda separata qui sopra.";return;}
      for(const event of events){
        const asset=assets.find(x=>x.external_id===event.provider_account_id);
        const channel=getChannel(event);
        const options=conversations.filter(c=>c.channel===channel&&!["closed","archived"].includes(String(c.status||"").toLowerCase()));
        const card=document.createElement("article");card.className="nws-event";
        const title=document.createElement("strong");title.textContent=(asset?.name||"Account Meta")+" · "+channel;
        const meta=document.createElement("p");meta.className="nws-muted";meta.textContent="Mittente ID: "+event.provider_conversation_id+" · Ricevuto: "+new Date(event.occurred_at||event.received_at).toLocaleString("it-IT");
        const message=document.createElement("p");message.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere";message.textContent=event.message_content||"Messaggio con allegato non testuale.";
        const select=document.createElement("select");select.setAttribute("aria-label","Seleziona la conversazione CRM da associare");
        select.add(new Option(options.length?"Seleziona il Lead verificato":"Nessuna conversazione aperta sul canale",""));
        for(const conversation of options)select.add(new Option(getLeadName(conversation)+" · "+(conversation.objective||"Conversazione"),conversation.id));
        const checkLabel=document.createElement("label");checkLabel.className="nws-muted";
        const checkbox=document.createElement("input");checkbox.type="checkbox";
        checkLabel.append(checkbox,document.createTextNode("Ho verificato personalmente che questo mittente corrisponde al Lead selezionato."));
        const button=document.createElement("button");button.type="button";button.textContent="Associa al Lead e importa messaggio";
        button.disabled=!options.length;
        button.addEventListener("click",()=>linkAndImport(event,channel,select.value,checkbox.checked,button));
        card.append(title,meta,message,select,checkLabel,button);host.append(card);
      }
    }
    async function linkAndImport(event,channel,conversationId,identityVerified,button){
      if(!conversationId){status("Seleziona prima la conversazione corretta.");return;}
      if(!identityVerified){status("Conferma la verifica umana dell'identità prima di associare il mittente.");return;}
      button.disabled=true;
      try{
        const owner=active.s.user.id;
        const conversation=conversations.find(x=>x.id===conversationId);
        if(!conversation||conversation.channel!==channel)throw new Error("La conversazione selezionata non corrisponde al canale del mittente.");
        const {error:linkError}=await active.c.from("nextway_social_conversation_links").upsert({
          owner_profile_id:owner,provider:"meta",provider_account_id:event.provider_account_id,
          provider_conversation_id:event.provider_conversation_id,conversation_id:conversationId,linked_by:owner,updated_at:new Date().toISOString()
        },{onConflict:"provider,provider_account_id,provider_conversation_id"});
        if(linkError)throw linkError;
        const {data:pending,error:pendingError}=await active.c.from("nextway_social_inbound_events").select("*")
          .eq("owner_profile_id",owner).eq("provider","meta")
          .eq("provider_account_id",event.provider_account_id)
          .eq("provider_conversation_id",event.provider_conversation_id)
          .eq("processing_status","unmatched").order("occurred_at",{ascending:true});
        if(pendingError)throw pendingError;
        const [priorResult,profileResult]=await Promise.all([
          active.c.from("nextway_setter_messages").select("ai_analysis")
            .eq("conversation_id",conversationId).eq("owner_profile_id",owner)
            .eq("direction","outgoing").not("source_inbound_message_id","is",null)
            .not("sent_at","is",null).order("created_at",{ascending:false}).limit(10),
          active.c.from("nextway_personal_profile").select("calendly_url").eq("owner_profile_id",owner).maybeSingle()
        ]);
        if(priorResult.error)throw priorResult.error;
        if(profileResult.error)throw profileResult.error;
        const hasSentQualificationQuestion=(priorResult.data||[]).some(x=>x.ai_analysis?.suggested_action==="ask_one_qualifying_question_then_offer_calendly");
        const calendlyUrl=profileResult.data?.calendly_url||"";
        let imported=0;
        for(const item of pending||[]){
          const classification=core.resolveReplyIntent(item.message_content,hasSentQualificationQuestion,calendlyUrl);
          const content=item.message_content||"Il contatto ha inviato un allegato. Apri il canale originale per visualizzarlo.";
          const inboundRow={
            conversation_id:conversationId,owner_profile_id:owner,direction:"incoming",content,
            message_type:item.payload_type==="attachment"?"attachment":"text",ai_generated:false,
            setter_channel:channel,provider:"meta",provider_account_id:item.provider_account_id,
            provider_conversation_id:item.provider_conversation_id,provider_message_id:item.provider_message_id,
            provider_event_id:item.provider_message_id,occurred_at:item.occurred_at||item.received_at,
            payload_type:item.payload_type,attachment_metadata:item.attachment_metadata||[],
            intent_classification:classification.intent,intent_confidence:classification.confidence,
            ai_analysis:{source:"deterministic_rules",suggested_action:classification.suggested_action,human_review_required:true},
            ai_draft_message:classification.draft_message,
            ai_draft_status:classification.opt_out?"suppressed":"awaiting_human_approval",
            opt_out_at:classification.opt_out?new Date().toISOString():null
          };
          let inboundId=null;
          const {data:inserted,error:insertError}=await active.c.from("nextway_setter_messages").insert(inboundRow).select("id").maybeSingle();
          if(insertError&&insertError.code!=="23505")throw insertError;
          inboundId=inserted?.id||null;
          const {error:cancelFollowupsError}=await active.c.from("nextway_setter_followups").update({status:"cancelled"})
            .eq("conversation_id",conversationId).eq("owner_profile_id",owner).eq("status","pending");
          if(cancelFollowupsError)throw cancelFollowupsError;
          if(!inboundId){
            const {data:existing,error:existingError}=await active.c.from("nextway_setter_messages").select("id")
              .eq("provider","meta").eq("provider_account_id",item.provider_account_id)
              .eq("provider_message_id",item.provider_message_id).maybeSingle();
            if(existingError||!existing)throw new Error("Non è stato possibile recuperare il messaggio già importato.");
            inboundId=existing.id;
          }
          if(classification.opt_out){
            const {error:suppressError}=await active.c.from("nextway_setter_messages").update({ai_draft_status:"suppressed",opt_out_at:new Date().toISOString()})
              .eq("conversation_id",conversationId).eq("owner_profile_id",owner).eq("direction","outgoing").is("sent_at",null).is("approved_by",null);
            if(suppressError)throw suppressError;
            await active.c.from("nextway_setter_conversations").update({status:"closed"}).eq("id",conversationId).eq("owner_profile_id",owner);
          }else if(classification.draft_message){
            const {error:draftError}=await active.c.from("nextway_setter_messages").insert({
              conversation_id:conversationId,owner_profile_id:owner,direction:"outgoing",
              content:classification.draft_message,message_type:"text",ai_generated:false,
              setter_channel:channel,setter_approach:classification.intent==="interest"?"collaboration":"curiosity",
              source_inbound_message_id:inboundId,intent_classification:classification.intent,
              intent_confidence:classification.confidence,
              ai_analysis:{source:"deterministic_rules",suggested_action:classification.suggested_action,human_review_required:true},
              ai_draft_status:"awaiting_human_approval"
            });
            if(draftError&&draftError.code!=="23505")throw draftError;
          }
          const {error:eventUpdateError}=await active.c.from("nextway_social_inbound_events").update({
            processing_status:"processed",matched_conversation_id:conversationId,processed_at:new Date().toISOString(),error_code:null
          }).eq("id",item.id).eq("owner_profile_id",owner);
          if(eventUpdateError)throw eventUpdateError;
          const {error:conversationUpdateError}=await active.c.from("nextway_setter_conversations").update({
            last_message_at:item.occurred_at||item.received_at,status:classification.opt_out?"closed":"open",updated_at:new Date().toISOString()
          }).eq("id",conversationId).eq("owner_profile_id",owner);
          if(conversationUpdateError)throw conversationUpdateError;
          imported++;
        }
        status("Associazione completata. Messaggi importati: "+imported+". Le bozze restano in attesa di approvazione umana; nessun invio effettuato.");
        await load();
        const setter=document.getElementById("nwst-conversation");
        if(setter){setter.value=conversationId;setter.dispatchEvent(new Event("change"));}
      }catch(error){status("Associazione non completata: "+(error.message||"errore"));button.disabled=false;}
    }
    $("nws-refresh").addEventListener("click",load);
    load();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();
