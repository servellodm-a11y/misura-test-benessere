(function(){
"use strict";
function init(){
 if(document.getElementById("nw-calendly-inbox")||window.NEXTWAY_DEMO_MODE)return;
 const anchor=document.getElementById("nw-social-inbox")||document.getElementById("nw-setter");
 if(!anchor||!window.NEXTWAY_CLOUD)return;
 const root=document.createElement("section");root.id="nw-calendly-inbox";
 root.style.cssText="max-width:1160px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033";
 root.innerHTML=`
 <style>
 #nw-calendly-inbox .nwc-card{background:#fff;border:1px solid #dce4ef;border-radius:12px;padding:16px;margin:10px 0}
 #nw-calendly-inbox .nwc-muted{font-size:12px;color:#657187;line-height:1.55}
 #nw-calendly-inbox .nwc-event{border:1px solid #dce4ef;border-radius:10px;padding:13px;margin:10px 0;background:#f8fafc}
 #nw-calendly-inbox .nwc-event[data-status="matched"]{background:#eff7f2}
 #nw-calendly-inbox .nwc-event[data-event-type="invitee.canceled"]{border-left:5px solid #b45309;background:#fff8ed}
 #nw-calendly-inbox .nwc-event[data-event-type="invitee.created"]{border-left:5px solid #2457d6}
 #nw-calendly-inbox select{display:block;width:100%;padding:10px;border:1px solid #ccd5e2;border-radius:8px;margin:8px 0;font:inherit}
 #nw-calendly-inbox button{border:0;border-radius:8px;padding:9px 12px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:6px 6px 6px 0}
 #nw-calendly-inbox button.secondary{background:#edf1f8;color:#263650;border:1px solid #dce4ef}
 #nw-calendly-inbox button:disabled{opacity:.55;cursor:not-allowed}
 #nw-calendly-inbox label{display:block;font-weight:650;font-size:13px;margin:8px 0}
 #nw-calendly-inbox input[type=checkbox]{margin-right:8px}
 #nw-calendly-inbox .nwc-status{background:#f4f7fb;padding:10px;border-radius:8px;white-space:pre-wrap;margin-top:10px}
 </style>
 <div class="nwc-card">
 <h3 style="margin-top:0">Calendly · appuntamenti e verifiche</h3>
 <p class="nwc-muted">Visualizza prenotazioni, cancellazioni, riprogrammazioni e no-show. Gli eventi con provenienza CRM valida vengono associati al Lead e, quando esiste una sola conversazione attiva, anche alla conversazione AI Setter. Gli altri restano in attesa di verifica manuale. NEXTWAY non invia conferme, promemoria o messaggi.</p>
 <label>Filtro eventi<select id="nwc-filter"><option value="unmatched">Da associare</option><option value="all">Tutti</option><option value="matched">Associati</option><option value="ignored">Ignorati</option><option value="failed">Da controllare</option></select></label>
 <button id="nwc-refresh" class="secondary" type="button">Aggiorna eventi Calendly</button>
 <div id="nwc-events">Caricamento…</div>
 <p id="nwc-status" class="nwc-status" role="status" aria-live="polite">In attesa di accesso all'account NEXTWAY ufficiale.</p>
 </div>`;
 anchor.insertAdjacentElement("afterend",root);
 const $=id=>root.querySelector("#"+id);
 let active=null,events=[],conversations=[];
 const labels={"invitee.created":"Nuova prenotazione","invitee.canceled":"Prenotazione cancellata","invitee_no_show.created":"No-show registrato","invitee_no_show.deleted":"No-show rimosso"};
 const states={unmatched:"Da associare",matched:"Associato",processed:"Elaborato",ignored:"Ignorato",failed:"Da controllare"};
 const say=t=>{$("nwc-status").textContent=t};
 const name=row=>{const lead=Array.isArray(row.lead)?row.lead[0]:row.lead;return lead?.display_name||"Lead senza nome"};
 const date=v=>v?new Date(v).toLocaleString("it-IT"):"Non disponibile";
 const tail=v=>v?String(v).split("/").filter(Boolean).slice(-2).join(" / "):"n/d";
 function openConversation(id){window.location.href="/nextway-ai.html?setterConversationId="+encodeURIComponent(id)+"#nw-setter";}
 async function load(){
  const button=$("nwc-refresh");button.disabled=true;button.textContent="Aggiornamento…";
  try{
   active=await window.NEXTWAY_CLOUD.active();
   if(!active?.c||!active?.s?.user)throw new Error("Accedi a NEXTWAY con il tuo account NEXTWAY ufficiale.");
   const owner=active.s.user.id;
   const [er,cr]=await Promise.all([
    active.c.from("nextway_calendly_webhook_events").select("id,event_type,resource_uri,invitee_uri,scheduled_event_uri,scheduled_start_time,scheduled_end_time,invitee_status,rescheduled,old_invitee_uri,new_invitee_uri,event_created_at,processing_status,matched_conversation_id,attributed_lead_id,lead:nextway_leads(display_name,is_test),received_at,error_code").eq("owner_profile_id",owner).order("received_at",{ascending:false}).limit(100),
    active.c.from("nextway_setter_conversations").select("id,lead_id,channel,status,objective,created_at,lead:nextway_leads(display_name,is_test)").eq("owner_profile_id",owner).order("created_at",{ascending:false}).limit(150)
   ]);
   if(er.error)throw er.error;if(cr.error)throw cr.error;
   events=er.data||[];conversations=cr.data||[];render();
   say("Eventi caricati: "+events.length+". Da associare: "+events.filter(x=>x.processing_status==="unmatched").length+".");
  }catch(e){say("Lettura Calendly non disponibile: "+(e.message||"errore")+". La ricezione esterna non è ancora attiva.");$("nwc-events").textContent="Pannello pronto. Gli eventi compariranno dopo l'attivazione autorizzata del webhook.";}
  finally{button.disabled=false;button.textContent="Aggiorna eventi Calendly";}
 }
 function render(){
  const host=$("nwc-events");host.replaceChildren();
  const filter=$("nwc-filter").value;const rows=events.filter(x=>filter==="all"||x.processing_status===filter);
  const cancellationByInvitee=new Map();
  events.filter(x=>x.event_type==="invitee.canceled").forEach(x=>{
   const key=[x.scheduled_event_uri||"",x.invitee_uri||""].join("|");
   const previous=cancellationByInvitee.get(key);
   if(!previous||new Date(x.received_at||0)>new Date(previous.received_at||0))cancellationByInvitee.set(key,x);
  });
  if(!rows.length){host.textContent=filter==="unmatched"?"Nessun appuntamento in attesa di associazione.":"Nessun evento per questo filtro.";return;}
  rows.forEach(item=>{
   const card=document.createElement("article");card.className="nwc-event";card.dataset.status=item.processing_status;card.dataset.eventType=item.event_type;
   const title=document.createElement("strong");
   const lifecycleKey=[item.scheduled_event_uri||"",item.invitee_uri||""].join("|");
   const cancellation=cancellationByInvitee.get(lifecycleKey);
   const createdWasCanceled=item.event_type==="invitee.created"&&cancellation&&new Date(cancellation.received_at||0)>=new Date(item.received_at||0);
   title.textContent=item.event_type==="invitee.canceled"?"Cancellazione ricevuta · stato finale cancellato · "+(states[item.processing_status]||item.processing_status):(labels[item.event_type]||item.event_type)+(createdWasCanceled?" · successivamente cancellata":"")+" · "+(states[item.processing_status]||item.processing_status);
   const detail=document.createElement("p");detail.className="nwc-muted";detail.textContent="Ricevuto: "+date(item.received_at)+" · Appuntamento: "+date(item.scheduled_start_time)+(item.scheduled_end_time?" – "+date(item.scheduled_end_time):"");
   const ids=document.createElement("p");ids.className="nwc-muted";ids.textContent="Evento: "+tail(item.scheduled_event_uri)+" · Invito: "+tail(item.invitee_uri);
   card.append(title,detail,ids);
   const attributedLead=Array.isArray(item.lead)?item.lead[0]:item.lead;
   if(item.attributed_lead_id){const attribution=document.createElement("p");attribution.className="nwc-muted";attribution.textContent="Lead CRM riconosciuto automaticamente: "+(attributedLead?.display_name||item.attributed_lead_id);card.append(attribution);}
   if(item.rescheduled||item.old_invitee_uri||item.new_invitee_uri){const r=document.createElement("p");r.className="nwc-muted";r.textContent="Riprogrammazione: "+(item.old_invitee_uri?"precedente "+tail(item.old_invitee_uri):"")+(item.new_invitee_uri?" · nuova "+tail(item.new_invitee_uri):"");card.append(r);}
   if(item.invitee_status||createdWasCanceled||item.event_type==="invitee.canceled"){const st=document.createElement("p");st.className="nwc-muted";st.textContent=item.event_type==="invitee.canceled"?"Stato finale della prenotazione: cancellata.":createdWasCanceled?"Stato finale della prenotazione: cancellata. Questo evento conserva la registrazione originaria della creazione.":"Stato Calendly: "+item.invitee_status;card.append(st);}
   if(item.event_type==="invitee.canceled"){const note=document.createElement("p");note.className="nwc-muted";note.textContent="La cancellazione corrisponde alla prenotazione originaria con lo stesso ID evento e invito. Le due notifiche restano nello storico; nessun appuntamento attivo viene indicato per questa prenotazione.";card.append(note);}
   if(item.error_code){const er=document.createElement("p");er.className="nwc-muted";er.textContent="Codice da controllare: "+item.error_code;card.append(er);}
   if(["unmatched","failed"].includes(item.processing_status)){
    const select=document.createElement("select");select.setAttribute("aria-label","Conversazione CRM da associare");select.add(new Option("Seleziona la conversazione dopo aver verificato l'identità",""));
    const attributedLeadIsValid=Boolean(item.attributed_lead_id&&attributedLead&&!attributedLead.is_test);
    const eligibleConversations=attributedLeadIsValid?conversations.filter(c=>c.lead_id===item.attributed_lead_id&&!["closed","archived"].includes(String(c.status||"").toLowerCase())&&!((Array.isArray(c.lead)?c.lead[0]:c.lead)?.is_test)): [];
    eligibleConversations.forEach(c=>select.add(new Option(name(c)+" · "+(c.objective||c.channel||"Conversazione"),c.id)));
    const guidance=document.createElement("p");guidance.className="nwc-muted";guidance.textContent=attributedLeadIsValid?(eligibleConversations.length?"Sono mostrate soltanto conversazioni attive del Lead CRM attribuito.":"Il Lead attribuito non ha conversazioni attive disponibili."):"Associazione manuale non disponibile: manca un'attribuzione CRM valida a un Lead non di test. Verifica prima la provenienza dell'evento; non vengono proposte conversazioni generiche.";
    card.append(guidance);
    if(!eligibleConversations.length)select.disabled=true;
    const label=document.createElement("label");label.className="nwc-muted";const check=document.createElement("input");check.type="checkbox";check.disabled=!eligibleConversations.length;label.append(check,document.createTextNode("Confermo di aver verificato manualmente che la prenotazione appartiene al Lead selezionato."));
    const associate=document.createElement("button");associate.type="button";associate.textContent="Associa alla conversazione";associate.disabled=true;
    const sync=()=>associate.disabled=!(select.value&&check.checked);select.addEventListener("change",sync);check.addEventListener("change",sync);
    associate.addEventListener("click",async()=>{associate.disabled=true;try{
     const {data,error}=await active.c.from("nextway_calendly_webhook_events").update({matched_conversation_id:select.value,processing_status:"matched",processed_at:new Date().toISOString(),error_code:null}).eq("id",item.id).eq("owner_profile_id",active.s.user.id).in("processing_status",["unmatched","failed"]).select("id").maybeSingle();
     if(error)throw error;if(!data)throw new Error("Evento già aggiornato o non più disponibile.");say("Evento associato. Nessun messaggio è stato inviato.");await load();
    }catch(e){say("Associazione non completata: "+(e.message||"errore"));associate.disabled=false;}});
    const ignore=document.createElement("button");ignore.type="button";ignore.className="secondary";ignore.textContent="Ignora evento";
    ignore.addEventListener("click",async()=>{if(!window.confirm("Archiviare questo evento senza associarlo a un Lead?"))return;ignore.disabled=true;try{
     const {data,error}=await active.c.from("nextway_calendly_webhook_events").update({processing_status:"ignored",processed_at:new Date().toISOString()}).eq("id",item.id).eq("owner_profile_id",active.s.user.id).in("processing_status",["unmatched","failed"]).select("id").maybeSingle();
     if(error)throw error;if(!data)throw new Error("Evento già aggiornato o non più disponibile.");say("Evento archiviato come ignorato.");await load();
    }catch(e){say("Aggiornamento non completato: "+(e.message||"errore"));ignore.disabled=false;}});
    card.append(select,label,associate,ignore);
   }else if(item.processing_status==="matched"&&item.matched_conversation_id){
    const c=conversations.find(x=>x.id===item.matched_conversation_id);const linked=document.createElement("p");linked.textContent="Conversazione associata: "+(c?name(c)+" · "+(c.objective||""):item.matched_conversation_id);
    const open=document.createElement("button");open.type="button";open.textContent="Apri conversazione";open.addEventListener("click",()=>openConversation(item.matched_conversation_id));
    const unlink=document.createElement("button");unlink.type="button";unlink.className="secondary";unlink.textContent="Rimuovi associazione";
    unlink.addEventListener("click",async()=>{if(!window.confirm("Rimuovere il collegamento CRM? L'evento tornerà tra quelli da associare."))return;unlink.disabled=true;try{
     const {error}=await active.c.from("nextway_calendly_webhook_events").update({matched_conversation_id:null,processing_status:"unmatched",processed_at:null}).eq("id",item.id).eq("owner_profile_id",active.s.user.id).eq("processing_status","matched");
     if(error)throw error;say("Associazione rimossa. L'evento è nuovamente in attesa di verifica.");await load();
    }catch(e){say("Rimozione non completata: "+(e.message||"errore"));unlink.disabled=false;}});
    card.append(linked,open,unlink);
   }
   host.append(card);
  });
 }
 $("nwc-filter").addEventListener("change",render);$("nwc-refresh").addEventListener("click",load);load();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
