(function (root) {
  "use strict";
  function buildApprovedPlan(planner, input) {
    if (!planner || typeof planner.planSequence !== "function") throw new Error("messaging_planner_unavailable");
    const now=input.now||new Date().toISOString(),actorId=String(input.actor_id||"").trim();
    const workspaceId=String(input.workspace_id||"").trim(),leadId=String(input.lead_id||"").trim();
    const channel=String(input.channel||"").trim(),basis=String(input.legal_basis||"").trim();
    const evidenceRef=String(input.evidence_ref||"").trim(),firstBody=String(input.first_message||"").trim();
    if(!actorId||!workspaceId||!leadId||!channel||!basis||!evidenceRef||!firstBody)throw new Error("messaging_approval_fields_required");
    const followUps=Array.isArray(input.follow_ups)?input.follow_ups:[];
    const delays=[0,24,72,168,336];
    const steps=[{body:firstBody,delay_hours:0},...followUps.map((value,index)=>({body:String(value||"").trim(),delay_hours:delays[index+1]})).filter(step=>step.body)];
    if(steps.length>5)throw new Error("messaging_sequence_max_five_steps");
    const stableText=channel+"\\n"+steps.map(step=>step.delay_hours+":"+step.body).join("\\n");
    let stableHash=2166136261;
    for(let i=0;i<stableText.length;i++){stableHash^=stableText.charCodeAt(i);stableHash=Math.imul(stableHash,16777619);}
    const day=now.slice(0,10).replace(/-/g,"");
    const sequenceKey=String(input.sequence_key||("nw-"+leadId+"-"+day+"-"+(stableHash>>>0).toString(36)));
    const authorization={purpose:"direct_marketing",basis,status:"approved",channels:[channel],reviewed_at:now,evidence_ref:evidenceRef,expires_at:input.valid_until||null};
    const messages=steps.map(step=>({body:step.body,delay_hours:step.delay_hours,approved:true,approved_at:now,approved_by:actorId}));
    const planned=planner.planSequence({
      workspace_id:workspaceId,lead_id:leadId,recipient_key:String(input.recipient_key||leadId),sequence_key:sequenceKey,channel,
      start_at:new Date(Date.parse(now)+60*1000).toISOString(),authorization,messages
    },[],now);
    if(!planned||planned.accepted!==true||!Array.isArray(planned.jobs)||!planned.jobs.length)
      throw new Error((planned&&planned.errors||["messaging_plan_rejected"]).join(", "));
    return {...planned,workspace_id:workspaceId,lead_id:leadId,conversation_id:input.conversation_id||null,sequence_key:sequenceKey,provider_dispatch_enabled:false};
  }

  function buildMultiChannelPlans(planner, input) {
    const base=input||{};
    const targets=Array.isArray(base.targets)?base.targets:[];
    if(!targets.length)throw new Error("multichannel_targets_required");
    const allowed={
      email:"email",
      whatsapp:"whatsapp",
      facebook:"facebook_messenger",
      instagram:"instagram_direct",
      linkedin:"linkedin"
    };
    const seen=new Set();
    const plans=[];
    targets.forEach(target=>{
      if(!target||target.verification_status!=="verified"||target.approved!==true)
        throw new Error("multichannel_target_must_be_verified_and_individually_approved");
      const channel=allowed[String(target.contact_type||"").toLowerCase()];
      if(!channel)throw new Error("multichannel_contact_type_unsupported");
      if(seen.has(channel))throw new Error("multichannel_duplicate_channel");
      seen.add(channel);
      const contactId=String(target.contact_id||"").trim();
      if(!contactId)throw new Error("multichannel_contact_id_required");
      const firstMessage=String(target.first_message||"").trim();
      if(!firstMessage)throw new Error("multichannel_message_required:"+channel);
      const plan=buildApprovedPlan(planner,{
        ...base,
        channel,
        recipient_key:contactId,
        first_message:firstMessage,
        follow_ups:Array.isArray(target.follow_ups)?target.follow_ups:[],
        sequence_key:String(base.sequence_prefix||("nw-"+base.lead_id))+"-"+channel+"-"+contactId
      });
      plans.push({...plan,contact_id:contactId,contact_type:target.contact_type,channel,provider_dispatch_enabled:false});
    });
    return {accepted:true,lead_id:String(base.lead_id||""),plans,channels:plans.map(plan=>plan.channel),provider_dispatch_enabled:false};
  }

  function buildRecoverableDraft(jobs, sequenceId) {
    const eligible=(Array.isArray(jobs)?jobs:[])
      .filter(job=>job&&job.sequence_id===sequenceId&&["scheduled","paused"].includes(job.status)&&Number.isInteger(Number(job.step))&&Number(job.step)>=0&&Number(job.step)<=4)
      .sort((a,b)=>Number(a.step)-Number(b.step));
    if(!eligible.length)return {channel:"",messages:[]};
    const messages=Array.from({length:Math.max(...eligible.map(job=>Number(job.step)))+1},()=> "");
    eligible.forEach(job=>{messages[Number(job.step)]=String(job.body||"");});
    return {channel:String(eligible[0].channel||""),messages};
  }

  function eventResultMessage(result, eventType) {
    if (result && result.status === "duplicate") return "Evento già registrato: nessuna modifica ripetuta.";
    if (!result || result.status !== "recorded") return "Esito dell'evento non confermato. Verifica lo storico prima di riprovare.";
    const jobs = Number(result.suppressed_jobs) || 0;
    const sequences = Number(result.suppressed_sequences) || 0;
    const revoked = Number(result.revoked_authorizations) || 0;
    if (eventType === "opt_out") {
      return "Richiesta di non essere più contattato registrata. Follow-up soppressi: " + jobs +
        "; sequenze arrestate: " + sequences + "; autorizzazioni revocate: " + revoked + ".";
    }
    if (jobs || sequences) {
      return "Evento registrato. Follow-up soppressi: " + jobs + "; sequenze arrestate: " + sequences + ".";
    }
    if (eventType === "bounce" || eventType === "delivery_failure") {
      return "Problema di consegna registrato. Nessun follow-up è stato soppresso automaticamente: verifica l'indirizzo o il canale prima di ogni ulteriore contatto.";
    }
    return "Evento registrato. Non risultavano follow-up pendenti da sopprimere.";
  }

  function providerStatus(registry) {
    if (!registry || typeof registry.list !== "function") return [];
    return registry.list().map(item => ({
      channel: item.channel,
      implemented: item.implemented === true,
      available: item.available === true && item.registered === true,
      registered: item.registered === true,
      mode: item.mode || "provider_pending",
      can_send: false
    }));
  }

  function init() {
    if(!root.document||document.getElementById("nw-messaging-workflow"))return;
    const cloud=root.NEXTWAY_CLOUD,planner=root.NEXTWAYMessaging,crm=root.NEXTWAYMessagingCRM,persistenceApi=root.NEXTWAYMessagingPersistence,adaptersApi=root.NEXTWAYMessagingAdapters;
    const gmailApi=root.NEXTWAYMessagingGmailReadOnly;
    const linkedinApi=root.NEXTWAYMessagingLinkedIn;
    const anchor=document.querySelector(".layout")||document.querySelector("main")||document.body;
    if(!cloud||!planner||!crm||!persistenceApi||!adaptersApi||!gmailApi||!linkedinApi||!anchor)return;
    const registry=adaptersApi.createRegistry();
    const panel=document.createElement("section");panel.id="nw-messaging-workflow";
    panel.style.cssText="max-width:1160px;margin:18px auto;padding:0 18px;font:14px system-ui;color:#172033";
    panel.innerHTML = `
      <style>
        #nw-messaging-workflow{max-width:1540px!important;padding:0 16px!important}
        #nw-messaging-workflow .nwm-inbox-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:8px 0 14px}
        #nw-messaging-workflow .nwm-inbox-grid{display:grid;grid-template-columns:minmax(245px,.82fr) minmax(390px,1.45fr) minmax(285px,.95fr);gap:14px;align-items:start}
        #nw-messaging-workflow .nwm-column{min-width:0}
        #nw-messaging-workflow .nwm-card{background:#fff;border:1px solid #dce4ef;border-radius:14px;padding:16px;margin:0 0 12px;box-shadow:0 3px 14px rgba(20,40,80,.045)}
        #nw-messaging-workflow .nwm-conversation-list{display:grid;gap:7px;margin-top:12px;max-height:520px;overflow:auto}
        #nw-messaging-workflow .nwm-conversation{display:block;width:100%;text-align:left;background:#f7f9fc;color:#24334b;border:1px solid #e1e7f0;border-radius:11px;padding:11px;margin:0;cursor:pointer}
        #nw-messaging-workflow .nwm-conversation[aria-current="true"]{background:#edf4ff;border-color:#6d9cf5;box-shadow:inset 3px 0 #2457d6}
        #nw-messaging-workflow .nwm-conversation strong,#nw-messaging-workflow .nwm-conversation small{display:block}
        #nw-messaging-workflow .nwm-conversation small{color:#657187;line-height:1.4;margin-top:3px}
        #nw-messaging-workflow .nwm-contact-summary{background:#f6f8fc;border-radius:10px;padding:12px;margin:10px 0}
        #nw-messaging-workflow .nwm-contact-summary p{margin:5px 0;font-size:12px;color:#59677c;overflow-wrap:anywhere}
        #nw-messaging-workflow .nwm-hidden-select{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important}
        #nw-messaging-workflow .nwm-history-message{background:#f7f9fc;border-radius:12px;padding:12px;margin:8px 0}
        #nw-messaging-workflow .nwm-history-message[data-direction="outbound"]{background:#edf4ff;margin-left:8%}
        #nw-messaging-workflow .nwm-history-message[data-direction="inbound"]{margin-right:8%}
        #nw-messaging-workflow .nwm-status{border:1px solid #dbe5f4;background:#f4f7fb}
        @media(max-width:980px){#nw-messaging-workflow .nwm-inbox-grid{grid-template-columns:minmax(220px,.8fr) minmax(0,1.4fr)}#nw-messaging-workflow .nwm-right-column{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}
        @media(max-width:650px){#nw-messaging-workflow .nwm-inbox-grid{grid-template-columns:1fr}#nw-messaging-workflow .nwm-right-column{grid-column:auto;display:block}#nw-messaging-workflow .nwm-grid{grid-template-columns:1fr}}
        #nw-messaging-workflow .nwm-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        #nw-messaging-workflow label{display:block;font-size:13px;font-weight:650;margin:8px 0}
        #nw-messaging-workflow input,#nw-messaging-workflow select,#nw-messaging-workflow textarea{display:block;width:100%;padding:9px;border:1px solid #ccd5e2;border-radius:8px;font:inherit;margin-top:4px}
        #nw-messaging-workflow textarea{min-height:74px}
        #nw-messaging-workflow button{border:0;border-radius:8px;padding:9px 12px;background:#2457d6;color:#fff;font-weight:700;cursor:pointer;margin:5px 5px 5px 0}
        #nw-messaging-workflow button.secondary{background:#edf1f8;color:#263650}
        #nw-messaging-workflow button:disabled{opacity:.55;cursor:not-allowed}
        #nw-messaging-workflow .nwm-muted{color:#657187;font-size:12px}
        #nw-messaging-workflow .nwm-status{white-space:pre-wrap;padding:10px;background:#f4f7fb;border-radius:8px;margin:10px 0}
        #nw-messaging-workflow .nwm-row{border-top:1px solid #e5eaf1;padding:10px 0}
        #nw-messaging-workflow .nwm-check{display:flex;gap:8px;align-items:flex-start;font-weight:500}
        #nw-messaging-workflow .nwm-check input{width:auto;margin:2px 0}
        @media(max-width:650px){#nw-messaging-workflow .nwm-grid{grid-template-columns:1fr}}
      </style>
      <div class="nwm-card">
        <h2 style="margin:0 0 6px">NEXTWAY · Messaggistica e CRM</h2>
        <p class="nwm-muted">Registra un'autorizzazione documentata, approva personalmente i testi e accodali nel CRM. <strong>La coda non invia messaggi:</strong> invio provider, WhatsApp, social ed email automatici sono disabilitati.</p>
        <div class="nwm-row">
          <div class="nwm-inbox-head"><h3 style="margin:8px 0">Conversazioni</h3><button id="nwm-refresh" type="button">Carica conversazioni</button></div>
          <div id="nwm-conversation-list" class="nwm-conversation-list" aria-label="Elenco conversazioni"><p class="nwm-muted">Carica le conversazioni per visualizzare i Lead idonei.</p></div>
          <label class="nwm-hidden-select">Conversazione selezionata
            <select id="nwm-candidate"><option value="">Carica prima le conversazioni</option></select>
          </label>
        </div>
        <div class="nwm-row">
          <h3 style="margin:8px 0">Canali e collegamenti disponibili</h3>
          <div id="nwm-provider-status" aria-live="polite"></div>
          <div class="nwm-row">
            <strong>Gmail · collegamento protetto in sola lettura</strong>
            <p class="nwm-muted">Collega il tuo account Google solo quando lo decidi. NEXTWAY chiede esclusivamente gmail.readonly. La posta viene consultata soltanto premendo il pulsante dedicato; nessun invio, modifica o creazione di bozze.</p>
            <button id="nwm-gmail-connect" type="button">Collega Gmail</button>
            <button id="nwm-gmail-read" class="secondary" type="button" disabled>Leggi conversazioni Gmail</button>
            <div id="nwm-gmail-status" class="nwm-muted" role="status" aria-live="polite">Verifica collegamento Gmail dopo l'accesso a NEXTWAY.</div>
            <div class="nwm-row"><strong>LinkedIn · collegamento e pubblicazione personale</strong><p class="nwm-muted">Collega l’identità LinkedIn e autorizza la pubblicazione sul tuo profilo personale. NEXTWAY non legge i post e non invia messaggi LinkedIn. Ogni pubblicazione richiede la tua conferma esplicita.</p><button id="nwm-linkedin-connect" type="button">Collega LinkedIn</button><div id="nwm-linkedin-status" class="nwm-muted" role="status" aria-live="polite">Verifica collegamento LinkedIn dopo l’accesso a NEXTWAY.</div><label for="nwm-linkedin-post-text">Testo del post LinkedIn</label><textarea id="nwm-linkedin-post-text" maxlength="3000" rows="5" placeholder="Prepara qui il testo del post."></textarea><div class="nwm-grid"><label>Data e ora di pubblicazione (ora italiana)<input id="nwm-linkedin-scheduled-at" type="datetime-local"></label><label class="nwm-check"><input id="nwm-linkedin-approve-content" type="checkbox"><span>Approvo il testo esatto di questo post.</span></label><label class="nwm-check"><input id="nwm-linkedin-authorize-schedule" type="checkbox"><span>Autorizzo la pubblicazione automatica di questo singolo post alla data e ora indicate.</span></label></div><button id="nwm-linkedin-save-draft" class="secondary" type="button">Salva bozza</button><button id="nwm-linkedin-schedule" type="button" disabled>Programma post</button><button id="nwm-linkedin-refresh-schedule" class="secondary" type="button">Aggiorna calendario</button><div id="nwm-linkedin-schedule-status" class="nwm-muted" role="status" aria-live="polite">Il calendario salva le bozze e le programmazioni nell'archivio ufficiale. Il dispatcher resta disattivato: nessuna pubblicazione automatica verrà eseguita.</div><div id="nwm-linkedin-schedule-list" class="nwm-muted" aria-live="polite">Caricamento calendario non ancora eseguito.</div><button id="nwm-linkedin-publish" type="button" disabled>Pubblica subito (richiede conferma)</button><div id="nwm-linkedin-publish-status" class="nwm-muted" role="status" aria-live="polite">La pubblicazione immediata si abilita dopo aver autorizzato w_member_social.</div></div>
            <div class="nwm-contact-summary">
              <strong>Registro unico dei recapiti professionali</strong>
              <p class="nwm-muted">Email, telefono, WhatsApp, profili social e sito sono collegati alla stessa scheda Lead. I recapiti rilevati dalla ricerca restano da verificare. Gmail utilizza esclusivamente email confermate; non abilita chiamate o invii.</p>
              <label>Lead<select id="nwm-gmail-contact-lead"><option value="">Caricamento Lead attivi…</option></select></label>
              <label>Tipo di recapito<select id="nwm-gmail-contact-type">
                <option value="email">Email</option><option value="phone">Telefono · solo dato</option><option value="whatsapp">WhatsApp · link messaggistica</option>
                <option value="linkedin">LinkedIn</option><option value="facebook">Facebook</option><option value="instagram">Instagram</option>
                <option value="website">Sito web</option><option value="social_profile">Altro profilo pubblico</option>
              </select></label>
              <label>Recapito<input id="nwm-gmail-contact-value" type="text" maxlength="500" autocomplete="off" placeholder="Email, numero o URL pubblico"></label>
              <label>Fonte pubblica (facoltativa)<input id="nwm-gmail-contact-source" type="url" maxlength="500" autocomplete="off" placeholder="https://..."></label>
              <button id="nwm-gmail-contact-add" class="secondary" type="button">Aggiungi / conferma recapito</button>
              <div id="nwm-gmail-contacts" aria-live="polite" class="nwm-muted">Seleziona un Lead per gestire i suoi recapiti professionali.</div>
            </div>
            <div id="nwm-gmail-threads" aria-live="polite"></div>
            <p class="nwm-muted">Gmail resta in sola lettura. Puoi registrare manualmente una conversazione nello storico di un Lead selezionato; vengono salvati soltanto metadati e anteprima, mai il contenuto integrale. L’identificativo del thread impedisce duplicati.</p>
          </div>
          <div class="nwm-row">
            <strong>Gmail · autorizzazione separata per invio approvato</strong>
            <p class="nwm-muted">Questa autorizzazione è distinta dalla sola lettura e richiede il permesso Gmail di invio. Serve a predisporre l'account mittente: non attiva l'invio, non crea bozze e non trasmette messaggi. Ogni futura email continuerà a richiedere approvazione umana e controlli server-side.</p>
            <button id="nwm-gmail-send-connect" type="button" disabled>Autorizzazione Gmail per invio non attiva</button>
            <div id="nwm-gmail-send-status" class="nwm-muted" role="status" aria-live="polite">Invio Gmail non abilitato: il relativo flusso OAuth e i controlli server-side non sono ancora attivi. Gmail resta in sola lettura.</div>
          </div>
        </div>
        <p id="nwm-status" class="nwm-status" role="status" aria-live="polite">Per caricare il CRM, usa il pulsante «Carica conversazioni» nella sezione Conversazioni. È necessario aver effettuato l’accesso a NEXTWAY.</p>
        <div class="nwm-row"><h3 style="margin:8px 0">Conversazioni escluse · motivazioni e verifiche</h3><div id="nwm-excluded" class="nwm-muted" aria-live="polite">Carica le conversazioni per vedere eventuali esclusioni.</div><div id="nwm-lifecycle-audit" class="nwm-muted" aria-live="polite">Lo storico degli arresti automatici comparirà qui per i Lead esclusi.</div></div>
        <div class="nwm-grid">
          <label>Canale autorizzato
            <select id="nwm-channel"><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="facebook_messenger">Facebook Messenger</option><option value="instagram_direct">Instagram Direct</option><option value="linkedin">LinkedIn</option><option value="sms">SMS</option><option value="manual">Manuale</option></select>
          </label>
        </div>
      </div>
      <div class="nwm-card">
        <h3 style="margin:0 0 6px">Dettagli del contatto</h3>
        <div id="nwm-contact-details" class="nwm-contact-summary" aria-live="polite">Seleziona una conversazione per vedere i dettagli del Lead.</div>
      </div>
      <div class="nwm-card">
        <h3 style="margin:0 0 6px">Messaggi multicanale per questo Lead</h3>
        <p class="nwm-muted">Prepara un testo distinto per ogni recapito verificato e approva ciascun canale separatamente. La registrazione accoda le bozze: nessun invio esterno è attivo.</p>
        <div id="nwm-multichannel-contacts" class="nwm-muted">Seleziona un Lead per caricare i recapiti verificati.</div>
        <button id="nwm-multichannel-save" type="button" class="secondary" disabled>Registra i messaggi approvati per canale</button>
        <p id="nwm-multichannel-status" class="nwm-muted" role="status" aria-live="polite"></p>
      </div>
      <div class="nwm-card">
        <h3 style="margin:0 0 6px">1. Autorizzazione al contatto</h3>
        <p class="nwm-muted">Compila solo se l'autorizzazione è stata realmente acquisita e puoi indicarne la prova. NEXTWAY non presume il consenso dalla semplice presenza del Lead nel CRM.</p>
        <div class="nwm-grid">
          <label>Base giuridica documentata<input id="nwm-basis" maxlength="160" placeholder="Indica la base verificata"></label>
          <label>Riferimento della prova<input id="nwm-evidence" maxlength="500" placeholder="Riferimento modulo, documento o registrazione"></label>
          <label>Autorizzazione valida fino a (facoltativo)<input id="nwm-valid-until" type="date"></label>
          <label>Motivo della revoca<input id="nwm-revoke-reason" maxlength="300" placeholder="Motivo della revoca"></label>
        </div>
        <div id="nwm-authorizations" class="nwm-muted">Seleziona un Lead per consultare le autorizzazioni.</div>
      </div>
      <div class="nwm-card">
        <h3 style="margin:0 0 6px">2. Testi approvati personalmente</h3>
        <label>Primo contatto<textarea id="nwm-message-1" maxlength="5000" placeholder="Inserisci il testo del primo contatto"></textarea></label>
        <label>Follow-up 1 · dopo 24 ore<textarea id="nwm-message-2" maxlength="5000" placeholder="Facoltativo"></textarea></label>
        <label>Follow-up 2 · dopo 72 ore<textarea id="nwm-message-3" maxlength="5000" placeholder="Facoltativo"></textarea></label>
        <label>Follow-up 3 · dopo 7 giorni<textarea id="nwm-message-4" maxlength="5000" placeholder="Facoltativo"></textarea></label>
        <label>Follow-up 4 · dopo 14 giorni<textarea id="nwm-message-5" maxlength="5000" placeholder="Facoltativo"></textarea></label>
        <label class="nwm-check"><input id="nwm-approved" type="checkbox"><span>Confermo di avere verificato l'autorizzazione per questo canale e di approvare personalmente tutti i testi inseriti.</span></label>
        <button id="nwm-enqueue" type="button">Registra autorizzazione e accoda testi approvati</button>
        <p class="nwm-muted">I testi vengono salvati come programmati. Nessun messaggio viene trasmesso a destinatari esterni.</p>
      </div>
      <div class="nwm-card">
        <h3 style="margin:0 0 6px">3. Risposte ed eventi registrati manualmente</h3>
        <div class="nwm-grid">
          <label>Evento<select id="nwm-event-type"><option value="reply">Risposta ricevuta</option><option value="opt_out">Richiesta di non essere più contattato</option><option value="negative">Risposta negativa</option><option value="appointment">Appuntamento fissato</option><option value="bounce">Email non recapitata</option><option value="delivery_failure">Problema di consegna</option></select></label>
          <label>Riferimento evento (facoltativo)<input id="nwm-event-key" maxlength="180" placeholder="Generato automaticamente se vuoto"></label>
        </div>
        <button id="nwm-record-event" class="secondary" type="button">Registra evento manuale</button>
        <p class="nwm-muted">Le risposte non vengono lette automaticamente da email, WhatsApp o social: fino all'attivazione di connettori e webhook autorizzati, vanno registrate qui.</p>
      </div>
      <div class="nwm-card">
        <h3 style="margin:0 0 6px">4. Storico conversazioni del Lead</h3>
        <p class="nwm-muted">Un'unica cronologia di bozze programmate, eventi, messaggi e chiamate registrati. Le voci inserite manualmente sono sempre indicate come non verificate. Nessuna inbox viene importata automaticamente.</p>
        <div class="nwm-grid">
          <label>Filtra per canale<select id="nwm-history-channel"><option value="all">Tutti i canali</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="facebook_messenger">Facebook Messenger</option><option value="instagram_direct">Instagram Direct</option><option value="linkedin">LinkedIn</option><option value="sms">SMS</option><option value="telephone">Telefono</option><option value="manual">Manuale / altro</option></select></label>
          <label>Filtra per direzione<select id="nwm-history-direction"><option value="all">Entrambe</option><option value="inbound">In entrata</option><option value="outbound">In uscita</option><option value="note">Note / attività</option></select></label>
        </div>
        <div id="nwm-followups" aria-live="polite" class="nwm-muted">I follow-up appariranno qui quando registrati.</div>
        <div id="nwm-history" aria-live="polite" class="nwm-muted">Seleziona un Lead per consultare lo storico.</div>
      </div>
      <div class="nwm-card">
        <h3 style="margin:0 0 6px">5. Registra un'interazione o una chiamata</h3>
        <p class="nwm-muted">Inserimento manuale — non verificato. Registra solo informazioni professionali pertinenti; non inserire dati sanitari sensibili o dettagli privati non necessari.</p>
        <label>Lead per registrazione manuale<select id="nwm-manual-activity-lead"><option value="">Caricamento Lead disponibili…</option></select></label>
        <div class="nwm-grid">
          <label>Tipo<select id="nwm-history-type"><option value="call">Telefonata</option><option value="message">Messaggio</option><option value="email">Email</option><option value="meeting">Incontro</option><option value="note">Nota</option></select></label>
          <label>Canale<select id="nwm-history-channel-entry"><option value="telephone">Telefono</option><option value="whatsapp">WhatsApp</option><option value="facebook_messenger">Facebook Messenger</option><option value="instagram_direct">Instagram Direct</option><option value="linkedin">LinkedIn</option><option value="email">Email</option><option value="sms">SMS</option><option value="manual">Altro / manuale</option></select></label>
          <label>Direzione<select id="nwm-history-direction-entry"><option value="outbound">In uscita</option><option value="inbound">In entrata</option><option value="note">Nota / promemoria</option></select></label>
          <label>Data e ora<input id="nwm-history-date" type="datetime-local"></label>
          <label>Prossimo follow-up (facoltativo)<input id="nwm-next-action-date" type="datetime-local"></label>
        </div>
        <label>Oggetto<input id="nwm-history-subject" maxlength="180" placeholder="Es. Telefonata di presentazione"></label>
        <label>Dettagli<textarea id="nwm-history-details" maxlength="3000" placeholder="Sintesi essenziale dell'interazione, senza dati sensibili"></textarea></label>
        <button id="nwm-history-save" class="secondary" type="button">Registra nello storico</button>
        <div id="nwm-manual-activity-history" aria-live="polite" class="nwm-muted">Seleziona un Lead per consultare lo storico delle attività.</div>
      </div>
      <div class="nwm-card"><h3 style="margin:0 0 6px">6. Coda persistente</h3><div id="nwm-queue" class="nwm-muted">Carica una conversazione per vedere i messaggi programmati.</div></div>
    `;
    anchor.insertAdjacentElement("afterend",panel);
    const cards=Array.from(panel.querySelectorAll(":scope > .nwm-card"));
    const grid=document.createElement("div");grid.className="nwm-inbox-grid";
    const left=document.createElement("div");left.className="nwm-column nwm-left-column";
    const center=document.createElement("div");center.className="nwm-column nwm-center-column";
    const right=document.createElement("div");right.className="nwm-column nwm-right-column";
    const head=document.createElement("div");head.className="nwm-inbox-head";
    const heading=document.createElement("div");heading.innerHTML="<h2 style='margin:0'>Centro comunicazioni</h2><p class='nwm-muted' style='margin:4px 0 0'>Inbox unificata collegata a Lead, conversazioni e CRM.</p>";
    head.append(heading);head.append(panel.querySelector("#nwm-refresh"));
    left.append(cards[0]);center.append(cards[4],cards[3],cards[5]);right.append(cards[1],cards[2],cards[6],cards[7],cards[8]);
    const ownerProfileCard=document.createElement("section");ownerProfileCard.className="nwm-card";
    const ownerProfileHeading=document.createElement("h3");ownerProfileHeading.style.margin="0 0 6px";ownerProfileHeading.textContent="Profilo mittente · fonte centrale";
    const ownerProfileContent=document.createElement("div");ownerProfileContent.id="nwm-owner-profile";ownerProfileContent.className="nwm-contact-summary";ownerProfileContent.setAttribute("aria-live","polite");
    const ownerProfileActions=document.createElement("div");
    const ownerProfileRefresh=document.createElement("button");ownerProfileRefresh.type="button";ownerProfileRefresh.className="secondary";ownerProfileRefresh.textContent="Aggiorna profilo";
    ownerProfileRefresh.addEventListener("click",()=>loadOwnerProfile());
    const editProfile=document.createElement("a");editProfile.href="#nextway-personal-profile";editProfile.textContent="Modifica profilo centrale";editProfile.style.cssText="display:inline-block;margin:8px 0 0 8px;font-size:13px";
    ownerProfileActions.append(ownerProfileRefresh,editProfile);
    ownerProfileCard.append(ownerProfileHeading,ownerProfileContent,ownerProfileActions);right.append(ownerProfileCard);
    grid.append(left,center,right);panel.replaceChildren(panel.querySelector("style"),head,grid);
    const $=id=>panel.querySelector("#"+id);let records=[],activeClient=null,persistence=null,gmailConnection=gmailApi.status(),linkedinConnection=linkedinApi.status(),instagramConnection={loading:true,connected:false,webhook_active:false};
    // The central personal profile is the single source for sender identity and public contact links.
    function renderOwnerProfile(profile){
      const target=$("nwm-owner-profile");target.replaceChildren();
      const addLine=(label,value,href)=>{
        const row=document.createElement("p");row.style.cssText="margin:6px 0;overflow-wrap:anywhere";
        const strong=document.createElement("strong");strong.textContent=label+": ";row.append(strong);
        if(href){const link=document.createElement("a");link.href=href;link.textContent=value;link.target="_blank";link.rel="noopener noreferrer";row.append(link);}
        else row.append(document.createTextNode(value||"Non configurato"));
        target.append(row);
      };
      if(!profile){const message=document.createElement("p");message.className="nwm-muted";message.textContent="Profilo centrale non disponibile. Riprova il caricamento.";target.append(message);return;}
      addLine("Nome mittente",String(profile.display_name||"Non configurato"));
      addLine("Email professionale",String(profile.public_email||"").trim(),profile.public_email?("mailto:"+encodeURIComponent(profile.public_email.trim())):"");
      const socials=[["LinkedIn",profile.linkedin_url],["Facebook",profile.facebook_url],["Instagram",profile.instagram_url],["Sito web pubblico",profile.website_url]];
      socials.forEach(([label,value])=>{
        let href="";
        try{const parsed=new URL(String(value||""));if(parsed.protocol==="https:"&&!parsed.username&&!parsed.password)href=parsed.href;}catch{}
        addLine(label,href?"Apri profilo":"Non configurato",href);
      });
      let calendly="";
      try{const parsed=new URL(String(profile.calendly_url||""));if(parsed.protocol==="https:"&&parsed.hostname==="calendly.com")calendly=parsed.href;}catch{}
      addLine("Calendly",calendly?"Link configurato · uso solo su interesse concreto":"Non configurato",calendly);
      const note=document.createElement("p");note.className="nwm-muted";note.textContent="Dati letti dal profilo personale centrale. Nessun numero telefonico o numero WhatsApp viene mostrato. Il link Calendly non viene inserito automaticamente nei messaggi.";target.append(note);
    }
    async function loadOwnerProfile(){
      const target=$("nwm-owner-profile");target.textContent="Lettura del profilo centrale…";
      try{
        if(typeof cloud.getPersonalProfile!=="function")throw new Error("Lettura profilo centrale non disponibile.");
        const profile=await cloud.getPersonalProfile();renderOwnerProfile(profile);
      }catch(error){renderOwnerProfile(null);const detail=document.createElement("p");detail.className="nwm-muted";detail.textContent=error.message;target.append(detail);}
    }
    function setStatus(message){$("nwm-status").textContent=message;}
    function renderProviderStatus(){
      const gmailState=gmailConnection,instagramState=instagramConnection;
      const target=$("nwm-provider-status");target.replaceChildren();
      providerStatus(registry).forEach(item=>{
        const row=document.createElement("div");row.className="nwm-row";
        const title=document.createElement("strong");
        const label=item.channel==="facebook_messenger"?"Facebook Messenger":item.channel==="instagram_direct"?"Instagram Direct":item.channel==="whatsapp"?"WhatsApp":item.channel==="linkedin"?"LinkedIn":item.channel==="email"?"Gmail / Email":item.channel.toUpperCase();
        const connectionLabel=item.channel==="email"
          ?(gmailState.connected?"Collegato · sola lettura":gmailState.unavailable?"Stato non disponibile":"Non collegato")
          :item.channel==="linkedin"
            ?(linkedinConnection.connected?(linkedinConnection.can_publish?"Collegato · pubblicazione autorizzata":"Collegato · sola identità"):linkedinConnection.unavailable?"Stato non disponibile":"Non collegato")
            :item.channel==="instagram_direct"
              ?(instagramState.loading?"Verifica stato…":instagramState.unavailable?"Stato non disponibile":instagramState.connected?(instagramState.webhook_active?"Account collegato · webhook attivo":"Account collegato · ricezione non attiva"):"Non collegato")
              :(item.available?"Disponibile in modalità manuale":"Non collegato / non disponibile");
        title.textContent=label+" · "+connectionLabel;
        const detail=document.createElement("p");detail.className="nwm-muted";
        detail.textContent=item.channel==="instagram_direct"?(instagramState.loading?"Lettura dello stato Instagram in corso.":instagramState.unavailable?"Stato Instagram non disponibile: "+(instagramState.error||"errore di lettura"):instagramState.connected?"Account professionale "+(instagramState.username?"@"+instagramState.username:"collegato")+". "+(instagramState.webhook_active?"Sottoscrizione Meta messages attiva.":"Sottoscrizione Meta messages non attiva.")+" La consegna effettiva dei DM e l'importazione nel CRM non sono ancora collaudate. Nessun invio Instagram è abilitato.":"Account Instagram professionale non collegato."):item.channel==="email"?(gmailState.connected?"Gmail collegato in sola lettura · "+(gmailState.email||"account autorizzato")+".":gmailState.unavailable?"Stato Gmail non disponibile: "+(gmailState.error||"configurazione server da completare"):"Gmail non collegato. È richiesta l'autorizzazione Google esplicita."):item.channel==="linkedin"?(linkedinConnection.connected?(linkedinConnection.can_publish?"Account LinkedIn collegato. Pubblicazione personale autorizzata; lettura post e messaggi non disponibili.":"Account LinkedIn collegato per identità. Aggiorna le autorizzazioni per abilitare la pubblicazione.") :linkedinConnection.unavailable?"Stato LinkedIn non disponibile: "+(linkedinConnection.error||"configurazione server da completare"):"Account LinkedIn non collegato."):(item.available?"Bozze assistite; invio disabilitato.":"Adapter non attivo. Nessuna lettura o scrittura dell'account.");
        row.append(title,detail);target.append(row);
      });
    }
    renderProviderStatus();
    loadOwnerProfile();
    async function refreshInstagramStatus(){
      instagramConnection={loading:true,connected:false,webhook_active:false};
      renderProviderStatus();
      try{
        const {c}=await cloud.active();
        const {data,error}=await c.functions.invoke("nextway-instagram-unified-oauth-status",{body:{}});
        if(error)throw error;
        if(!data||typeof data.connected!=="boolean")throw new Error(data?.error||"Risposta Instagram non valida.");
        const assets=Array.isArray(data.assets)?data.assets:[];
        const webhook=data.webhook_subscription||{};
        instagramConnection={
          loading:false,
          connected:data.connected===true,
          username:assets[0]?.username||"",
          webhook_active:data.connected===true&&webhook.status==="active"&&Number(webhook.subscribed_accounts||0)>0,
          unavailable:false
        };
      }catch(error){
        instagramConnection={loading:false,connected:false,webhook_active:false,unavailable:true,error:String(error.message||error)};
      }
      renderProviderStatus();
    }
    async function refreshGmailStatus(){
      const statusTarget=$("nwm-gmail-status"),readButton=$("nwm-gmail-read");
      statusTarget.textContent="Verifica collegamento Gmail…";
      try{
        const {c}=await cloud.active();
        gmailConnection=await gmailApi.getStatus(c);
        renderProviderStatus();
        if(gmailConnection.connected){
          statusTarget.textContent="Collegato: "+(gmailConnection.email||"account Google autorizzato")+". Permesso: sola lettura.";
          readButton.disabled=false;
        }else{
          const missing=gmailConnection.configuration&&Array.isArray(gmailConnection.configuration.missing)?gmailConnection.configuration.missing:[];
          statusTarget.textContent=gmailConnection.unavailable?"Collegamento non ancora attivo: "+(gmailConnection.error||"configurazione OAuth server da completare"):missing.length?"Gmail non collegato. Configurazione server mancante: "+missing.join(", "):"Nessun account Gmail collegato. Configurazione server pronta per l'autorizzazione.";
          readButton.disabled=true;
        }
      }catch(error){
        gmailConnection={...gmailApi.status(),unavailable:true,error:String(error.message||error)};
        renderProviderStatus();statusTarget.textContent="Accedi a NEXTWAY per verificare Gmail: "+gmailConnection.error;
        readButton.disabled=true;
      }
    }
    async function refreshLinkedInStatus(){
      const target=$("nwm-linkedin-status"),button=$("nwm-linkedin-connect");
      target.textContent="Verifica collegamento LinkedIn…";
      try{
        const {c}=await cloud.active();
        linkedinConnection=await linkedinApi.getStatus(c);
        renderProviderStatus();
        if(linkedinConnection.connected){
          const expiry=linkedinConnection.token_expires_at?new Date(linkedinConnection.token_expires_at):null;
          const publishButton=$("nwm-linkedin-publish");
          if(linkedinConnection.can_publish){
            target.textContent="LinkedIn collegato correttamente"+(expiry&&Number.isFinite(expiry.getTime())?". Token valido fino al "+expiry.toLocaleDateString("it-IT")+".":".")+" Pubblicazione sul profilo personale autorizzata. Lettura post e messaggi non disponibili.";
            button.textContent="LinkedIn collegato";button.disabled=true;
            publishButton.disabled=false;$("nwm-linkedin-publish-status").textContent="Autorizzazione di pubblicazione attiva. Ogni post richiede conferma esplicita.";
          }else{
            target.textContent="LinkedIn collegato"+(expiry&&Number.isFinite(expiry.getTime())?". Token valido fino al "+expiry.toLocaleDateString("it-IT")+".":".")+" ma autorizzato soltanto per l’identità. Aggiorna le autorizzazioni per abilitare la pubblicazione.";
            button.textContent="Aggiorna autorizzazioni LinkedIn";button.disabled=false;
            publishButton.disabled=true;$("nwm-linkedin-publish-status").textContent="Serve autorizzare la pubblicazione tramite LinkedIn.";
          }
        }else{
          target.textContent=linkedinConnection.unavailable?"Stato non disponibile: "+(linkedinConnection.error||"servizio temporaneamente non disponibile"):"Nessun account LinkedIn collegato.";
          button.textContent="Collega LinkedIn";button.disabled=false;
          $("nwm-linkedin-publish").disabled=true;
        }
      }catch(error){
        linkedinConnection={...linkedinApi.status(),unavailable:true,error:String(error.message||error)};
        $("nwm-linkedin-publish").disabled=true;
        renderProviderStatus();target.textContent="Accedi a NEXTWAY per verificare LinkedIn: "+linkedinConnection.error;
      }
    }
    $("nwm-linkedin-connect").addEventListener("click",async()=>{
      const button=$("nwm-linkedin-connect"),feedback=$("nwm-linkedin-status");button.disabled=true;
      feedback.textContent="Preparazione del collegamento sicuro a LinkedIn…";
      try{
        const {c}=await cloud.active();
        const authorizationUrl=await linkedinApi.startOAuth(c);
        window.location.assign(authorizationUrl);
      }catch(error){feedback.textContent="Collegamento non avviato: "+String(error.message||error);button.disabled=false;}
    });
    $("nwm-linkedin-publish").addEventListener("click",async()=>{
      const button=$("nwm-linkedin-publish"),feedback=$("nwm-linkedin-publish-status"),text=$("nwm-linkedin-post-text").value.trim();
      if(!linkedinConnection.connected||!linkedinConnection.can_publish){feedback.textContent="Pubblicazione non autorizzata. Aggiorna prima le autorizzazioni LinkedIn.";return;}
      if(!text){feedback.textContent="Inserisci il testo del post.";return;}
      if(!window.confirm("Confermi la pubblicazione di questo testo sul tuo profilo LinkedIn? Dopo la conferma il post sarà visibile secondo le impostazioni di LinkedIn."))return;
      button.disabled=true;feedback.textContent="Invio del post a LinkedIn…";
      try{
        const {c}=await cloud.active();
        const result=await linkedinApi.publish(c,text);
        feedback.textContent="Post pubblicato correttamente su LinkedIn."+(result.id?" Identificativo: "+result.id: "");
        $("nwm-linkedin-post-text").value="";
      }catch(error){feedback.textContent="Pubblicazione non completata: "+String(error.message||error);}
      finally{button.disabled=!linkedinConnection.can_publish;}
    });
    async function linkedinScheduleRequest(payload){
      const {c}=await cloud.active();
      const {data,error}=await c.functions.invoke("nextway-linkedin-schedule",{body:payload});
      if(error)throw new Error(data&&data.error?data.error:error.message||"Servizio calendario LinkedIn non disponibile.");
      if(data&&data.error)throw new Error(data.error);
      return data||{};
    }
    function renderLinkedInSchedule(posts){
      const target=$("nwm-linkedin-schedule-list");target.replaceChildren();
      if(!posts.length){target.textContent="Nessun post nel calendario LinkedIn.";return;}
      posts.forEach(post=>{
        const row=document.createElement("div");row.className="nwm-row";
        const title=document.createElement("strong");title.textContent=new Date(post.scheduled_at).toLocaleString("it-IT",{dateStyle:"medium",timeStyle:"short"})+" · "+String(post.status||"");row.append(title);
        const body=document.createElement("p");body.className="nwm-muted";body.textContent=String(post.content||"").slice(0,240);row.append(body);
        if(post.status==="scheduled") {const note=document.createElement("p");note.className="nwm-muted";note.textContent="Approvazione registrata. Dispatcher disattivato. Nessuna pubblicazione automatica verrà eseguita.";row.append(note);}
        if(["draft","scheduled","failed"].includes(post.status)){
          const cancel=document.createElement("button");cancel.type="button";cancel.className="secondary";cancel.textContent="Annulla";
          cancel.addEventListener("click",async()=>{cancel.disabled=true;try{await linkedinScheduleRequest({action:"cancel",id:post.id});await loadLinkedInSchedule();}catch(error){$("nwm-linkedin-schedule-status").textContent="Annullamento non completato: "+String(error.message||error);cancel.disabled=false;}});
          row.append(cancel);
        }
        target.append(row);
      });
    }
    async function loadLinkedInSchedule(){
      const target=$("nwm-linkedin-schedule-list");target.textContent="Caricamento calendario LinkedIn…";
      try{const result=await linkedinScheduleRequest({action:"list"});renderLinkedInSchedule(Array.isArray(result.posts)?result.posts:[]);}
      catch(error){target.textContent="Calendario non disponibile: "+String(error.message||error);}
    }
    $("nwm-linkedin-save-draft").addEventListener("click",async()=>{
      const button=$("nwm-linkedin-save-draft"),feedback=$("nwm-linkedin-schedule-status"),text=$("nwm-linkedin-post-text").value.trim();
      if(!text){feedback.textContent="Inserisci il testo da salvare.";return;}
      button.disabled=true;feedback.textContent="Salvataggio bozza…";
      try{await linkedinScheduleRequest({action:"save_draft",content:text,timezone:"Europe/Rome",idempotency_key:crypto.randomUUID()});feedback.textContent="Bozza salvata nell'archivio ufficiale. Non è stata pubblicata.";await loadLinkedInSchedule();}
      catch(error){feedback.textContent="Salvataggio non completato: "+String(error.message||error);}
      finally{button.disabled=false;}
    });
    $("nwm-linkedin-schedule").addEventListener("click",async()=>{
      const button=$("nwm-linkedin-schedule"),feedback=$("nwm-linkedin-schedule-status"),text=$("nwm-linkedin-post-text").value.trim(),dateValue=$("nwm-linkedin-scheduled-at").value;
      if(!text){feedback.textContent="Inserisci il testo del post.";return;}
      if(!$("nwm-linkedin-approve-content").checked||!$("nwm-linkedin-authorize-schedule").checked){feedback.textContent="Per programmare devi confermare entrambe le autorizzazioni per questo post.";return;}
      if(!dateValue||!Number.isFinite(Date.parse(dateValue))){feedback.textContent="Indica data e ora future.";return;}
      if(!window.confirm("Confermi la programmazione e la pubblicazione automatica di questo specifico testo sul tuo profilo LinkedIn? Il dispatcher resta disattivato: la programmazione non pubblicherà automaticamente il post."))return;
      button.disabled=true;feedback.textContent="Registrazione del post programmato…";
      try{
        const result=await linkedinScheduleRequest({action:"schedule",content:text,scheduled_at:new Date(dateValue).toISOString(),timezone:"Europe/Rome",confirm_content_approval:true,confirm_scheduled_publish:true,idempotency_key:crypto.randomUUID()});
        feedback.textContent="Post registrato nel calendario ufficiale per "+new Date(result.post.scheduled_at).toLocaleString("it-IT")+". Il dispatcher è disattivato: nessuna pubblicazione automatica partirà durante il collaudo.";
        $("nwm-linkedin-approve-content").checked=false;$("nwm-linkedin-authorize-schedule").checked=false;await loadLinkedInSchedule();
      }catch(error){feedback.textContent="Programmazione non completata: "+String(error.message||error);}
      finally{button.disabled=false;}
    });
    $("nwm-linkedin-refresh-schedule").addEventListener("click",loadLinkedInSchedule);
    $("nwm-linkedin-approve-content").addEventListener("change",()=>{$("nwm-linkedin-schedule").disabled=!($("nwm-linkedin-approve-content").checked&&$("nwm-linkedin-authorize-schedule").checked);});
    $("nwm-linkedin-authorize-schedule").addEventListener("change",()=>{$("nwm-linkedin-schedule").disabled=!($("nwm-linkedin-approve-content").checked&&$("nwm-linkedin-authorize-schedule").checked);});
    const linkedinCallback=linkedinApi.callbackMessage(location.search);
    if(linkedinCallback){
      const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete("linkedin_oauth");
      history.replaceState({},document.title,cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);
      $("nwm-linkedin-status").textContent=linkedinCallback.message;
      refreshLinkedInStatus();
    }else refreshLinkedInStatus();
    refreshInstagramStatus();
    loadLinkedInSchedule();
    $("nwm-gmail-connect").addEventListener("click",async()=>{
      const button=$("nwm-gmail-connect");button.disabled=true;
      try{
        const {c}=await cloud.active();
        const authorizationUrl=await gmailApi.startOAuth(c);
        window.location.assign(authorizationUrl);
      }catch(error){$("nwm-gmail-status").textContent="Collegamento non avviato: "+String(error.message||error);}
      finally{button.disabled=false;}
    });
    $("nwm-gmail-send-connect").addEventListener("click",async()=>{
      const button=$("nwm-gmail-send-connect"),feedback=$("nwm-gmail-send-status");
      const record=selectedRecord();
      if(!record||!record.workspace_id){feedback.textContent="Seleziona una conversazione appartenente al workspace da autorizzare.";return;}
      button.disabled=true;feedback.textContent="Preparazione del consenso Google separato…";
      try{
        const {c}=await cloud.active();
        const {data,error}=await c.functions.invoke("nextway-gmail-send-oauth-start",{body:{workspace_id:record.workspace_id}});
        if(error)throw new Error(data&&data.error?data.error:error.message||"Avvio OAuth Gmail non disponibile.");
        if(data&&data.error)throw new Error(data.error);
        const authorizationUrl=typeof data?.authorization_url==="string"?data.authorization_url:"";
        const parsed=new URL(authorizationUrl);
        const expectedScopes=["openid","https://www.googleapis.com/auth/userinfo.email","https://www.googleapis.com/auth/gmail.send"];
        const returnedScopes=Array.isArray(data?.scopes)?data.scopes:[];
        if(parsed.protocol!=="https:"||parsed.hostname!=="accounts.google.com"||parsed.pathname!=="/o/oauth2/v2/auth"||
          returnedScopes.length!==expectedScopes.length||expectedScopes.some(scope=>!returnedScopes.includes(scope))){
          throw new Error("Richiesta OAuth non conforme agli scope Gmail previsti. Operazione interrotta.");
        }
        window.location.assign(parsed.href);
      }catch(error){feedback.textContent="Autorizzazione non avviata: "+String(error.message||error);button.disabled=false;}
    });

    let gmailLeadOptions=[];
    async function importGmailThread(thread,leadId,button,feedback){
      if(!thread||!thread.thread_id||!leadId){feedback.textContent="Seleziona il Lead corretto prima di registrare l’email.";return;}
      button.disabled=true;feedback.textContent="Registrazione nello storico CRM…";
      try{
        const lead=gmailLeadOptions.find(item=>item.id===leadId);
        if(!lead)throw new Error("Lead non disponibile. Aggiorna l’elenco e riprova.");
        const parsedDate=Date.parse(thread.date||"");
        const occurredAt=Number.isFinite(parsedDate)?new Date(parsedDate).toISOString():new Date().toISOString();
        const details=[
          "Email ricevuta da Gmail · importazione manuale · sola lettura",
          "Mittente: "+String(thread.from||thread.matched_contact||"Non disponibile"),
          "Destinatario: "+String(thread.to||"Non disponibile"),
          "Data dichiarata da Gmail: "+String(thread.date||"Non disponibile"),
          "Messaggi nella conversazione: "+String(thread.message_count||1),
          "Anteprima Gmail: "+String(thread.snippet||"").slice(0,500)
        ].join("\n");
        const saved=await cloud.addLeadActivity(leadId,{
          activity_type:"email",subject:String(thread.subject||"(senza oggetto)").slice(0,180),
          details,occurred_at:occurredAt,source_system:"gmail",source_external_id:String(thread.thread_id)
        });
        feedback.textContent=saved.already_exists
          ?(saved.lead_id===leadId
            ?"Questa conversazione Gmail è già presente nello storico di "+String(lead.display_name||"questo Lead")+". Nessun duplicato creato."
            :"Questa conversazione Gmail è già registrata su un altro Lead. Nessun duplicato creato.")
          :"Email registrata nello storico del Lead "+String(lead.display_name||"selezionato")+".";
        button.textContent=saved.already_exists?"Già registrata":"Registrata";
      }catch(error){feedback.textContent="Registrazione non riuscita: "+String(error.message||error);button.disabled=false;}
    }
    function renderGmailThreads(result){
      const target=$("nwm-gmail-threads");target.replaceChildren();
      const heading=document.createElement("p");heading.className="nwm-muted";
      heading.textContent="Conversazioni lette da "+(result.email||"Gmail")+" · "+result.threads.length+" risultati. Sono mostrati solo metadati e anteprima.";
      target.append(heading);
      if(!result.threads.length){const empty=document.createElement("p");empty.className="nwm-muted";empty.textContent=String(result.reason||"Nessuna conversazione da mittenti Lead trovata.");target.append(empty);return;}
      result.threads.forEach(thread=>{
        const item=document.createElement("article");item.className="nwm-row";
        const subject=document.createElement("strong");subject.textContent=String(thread.subject||"(senza oggetto)");
        const from=document.createElement("p");from.className="nwm-muted";from.textContent="Da: "+String(thread.from||"Non disponibile");
        const to=document.createElement("p");to.className="nwm-muted";to.textContent="A: "+String(thread.to||"Non disponibile");
        const date=document.createElement("p");date.className="nwm-muted";date.textContent=String(thread.date||"Data non disponibile")+" · "+String(thread.message_count||0)+" messaggi";
        const snippet=document.createElement("p");snippet.textContent=String(thread.snippet||"").slice(0,500);
        const leadLabel=document.createElement("label");leadLabel.textContent="Registra nello storico del Lead";
        const leadSelect=document.createElement("select");leadSelect.setAttribute("aria-label","Lead a cui associare questa email");
        leadSelect.add(new Option("Seleziona il Lead corretto",""));
        gmailLeadOptions.forEach(lead=>leadSelect.add(new Option(String(lead.display_name||"Lead senza nome"),lead.id)));
        const save=document.createElement("button");save.type="button";save.className="secondary";save.textContent="Registra nello storico";save.disabled=!gmailLeadOptions.length||!thread.thread_id;
        const feedback=document.createElement("p");feedback.className="nwm-muted";feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
        save.addEventListener("click",()=>importGmailThread(thread,leadSelect.value,save,feedback));
        leadLabel.append(leadSelect);item.append(subject,from,to,date,snippet,leadLabel,save,feedback);target.append(item);
      });
    }
    $("nwm-gmail-read").addEventListener("click",async()=>{
      const button=$("nwm-gmail-read");button.disabled=true;
      const target=$("nwm-gmail-threads");target.textContent="Lettura metadati Gmail…";
      try{
        const {c}=await cloud.active();
        const result=await gmailApi.listThreads(c,{max_results:15});
        renderGmailThreads(result);
        $("nwm-gmail-status").textContent="Consultazione completata. Nessuna email è stata modificata o inviata.";
      }catch(error){target.textContent="Lettura non riuscita: "+String(error.message||error);}
      finally{button.disabled=false;}
    });
    const gmailCallback=gmailApi.callbackMessage(location.search);
    if(gmailCallback){
      const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete("gmail_oauth");
      history.replaceState({},document.title,cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);
      $("nwm-gmail-status").textContent=gmailCallback.message;
      if(gmailCallback.result==="connected_read_only")refreshGmailStatus();
    }else refreshGmailStatus();
    const sendOAuthResult=new URLSearchParams(location.search).get("gmail_send_oauth");
    if(sendOAuthResult){
      const messages={
        connected_send_authorized:"Account Google autorizzato per il permesso Gmail di invio. L'invio NEXTWAY resta disabilitato.",
        authorization_denied:"Autorizzazione Gmail per invio rifiutata. Nessuna modifica all'account.",
        authorization_state_invalid:"Richiesta OAuth scaduta o non valida. Riprova.",
        server_configuration_missing:"Configurazione server OAuth incompleta. Nessun account è stato collegato.",
        server_encryption_key_invalid:"Chiave di cifratura server non valida. Collegamento non completato.",
        google_token_exchange_failed:"Google non ha completato lo scambio OAuth. Riprova.",
        google_scope_mismatch:"I permessi concessi non corrispondono a quelli richiesti. Account non collegato.",
        google_identity_unverified:"Identità Google non verificata. Account non collegato.",
        connection_storage_failed:"Non è stato possibile conservare in modo sicuro il collegamento.",
        authorization_processing_failed:"Elaborazione OAuth non completata. Riprova."
      };
      $("nwm-gmail-send-status").textContent=messages[sendOAuthResult]||"Esito del collegamento Gmail: "+sendOAuthResult;
      const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete("gmail_send_oauth");
      history.replaceState({},document.title,cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);
    }
    function selectedRecord(){return records.find(record=>record.conversation_id===$("nwm-candidate").value)||null;}
    async function gmailContactsAction(body){
      const {c}=await cloud.active();
      const {data,error}=await c.functions.invoke("nextway-gmail-contacts",{body});
      if(error)throw new Error(data&&data.error?data.error:error.message||"Gestione recapiti Gmail non disponibile.");
      if(data&&data.error)throw new Error(data.error);
      return data||{};
    }
    async function loadGmailLeadOptions(){
      const select=$("nwm-gmail-contact-lead");select.replaceChildren(new Option("Caricamento Lead attivi…",""));
      try{
        const result=await gmailContactsAction({action:"list_leads"});
        select.replaceChildren(new Option(result.leads.length?"Seleziona un Lead":"Nessun Lead attivo",""));
        gmailLeadOptions=Array.isArray(result.leads)?result.leads.filter(lead=>lead&&typeof lead.id==="string"):[];
        gmailLeadOptions.forEach(lead=>select.add(new Option(String(lead.display_name||"Lead senza nome"),lead.id)));
        if(result.leads.length)await loadGmailLeadContacts();
        else $("nwm-gmail-contacts").textContent="Non ci sono Lead attivi a cui associare indirizzi email.";
      }catch(error){select.replaceChildren(new Option("Lead non disponibili",""));$("nwm-gmail-contacts").textContent="Impossibile caricare i Lead: "+error.message;}
    }
    async function loadGmailLeadContacts(){
      const target=$("nwm-gmail-contacts"),leadId=$("nwm-gmail-contact-lead").value;
      target.replaceChildren();
      if(!leadId){target.textContent="Seleziona un Lead per gestire i suoi recapiti professionali.";return;}
      target.textContent="Caricamento recapiti del Lead…";
      try{
        const result=await gmailContactsAction({action:"list",lead_id:leadId});
        target.replaceChildren();
        const title=document.createElement("p");title.className="nwm-muted";title.textContent="Recapiti registrati: "+result.contacts.length+" · i dati rilevati automaticamente non sono considerati verificati.";target.append(title);
        if(!result.contacts.length){const empty=document.createElement("p");empty.className="nwm-muted";empty.textContent="Nessun recapito associato al Lead.";target.append(empty);}
        const labels={email:"Email",phone:"Telefono",whatsapp:"WhatsApp",linkedin:"LinkedIn",facebook:"Facebook",instagram:"Instagram",website:"Sito web",social_profile:"Profilo pubblico"};
        result.contacts.forEach(contact=>{
          const row=document.createElement("div");row.className="nwm-row";row.style.cssText="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap";
          const detail=document.createElement("div");
          const value=document.createElement("strong");value.textContent=(labels[contact.contact_type]||contact.contact_type)+": "+contact.display_value;
          const status=document.createElement("p");status.className="nwm-muted";status.textContent=(contact.verification_status==="verified"?"VERIFICATO":contact.verification_status==="rejected"?"RIFIUTATO":"DA VERIFICARE")+" · "+(contact.source_type==="manual"?"inserito manualmente":"fonte pubblica");
          detail.append(value,status);
          if(contact.source_url){const source=document.createElement("a");source.href=contact.source_url;source.target="_blank";source.rel="noopener noreferrer";source.textContent=contact.source_title||"Apri fonte";detail.append(source);}
          const actions=document.createElement("div");actions.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
          if(contact.verification_status!=="verified"){
            const verify=document.createElement("button");verify.type="button";verify.className="secondary";verify.textContent="Conferma";
            verify.addEventListener("click",async()=>{verify.disabled=true;try{await gmailContactsAction({action:"verify",lead_id:leadId,contact_id:contact.id});await loadGmailLeadContacts();$("nwm-gmail-status").textContent="Recapito verificato manualmente.";}catch(error){$("nwm-gmail-status").textContent=error.message;verify.disabled=false;}});
            actions.append(verify);
          }else{
            const reject=document.createElement("button");reject.type="button";reject.className="secondary";reject.textContent="Rifiuta";
            reject.addEventListener("click",async()=>{reject.disabled=true;try{await gmailContactsAction({action:"reject",lead_id:leadId,contact_id:contact.id});await loadGmailLeadContacts();$("nwm-gmail-status").textContent="Recapito escluso dalla lista dei verificati.";}catch(error){$("nwm-gmail-status").textContent=error.message;reject.disabled=false;}});
            actions.append(reject);
          }
          const remove=document.createElement("button");remove.type="button";remove.className="secondary";remove.textContent="Rimuovi";
          remove.addEventListener("click",async()=>{remove.disabled=true;try{await gmailContactsAction({action:"remove",lead_id:leadId,contact_id:contact.id});await loadGmailLeadContacts();$("nwm-gmail-status").textContent="Recapito rimosso dal registro centrale.";}catch(error){$("nwm-gmail-status").textContent=error.message;remove.disabled=false;}});
          actions.append(remove);row.append(detail,actions);target.append(row);
        });
      }catch(error){target.textContent="Recapiti non disponibili: "+error.message;}
    }
    $("nwm-gmail-contact-lead").addEventListener("change",loadGmailLeadContacts);
    $("nwm-gmail-contact-add").addEventListener("click",async()=>{
      const leadId=$("nwm-gmail-contact-lead").value,button=$("nwm-gmail-contact-add");
      const type=$("nwm-gmail-contact-type").value,value=$("nwm-gmail-contact-value").value.trim(),source=$("nwm-gmail-contact-source").value.trim();
      if(!leadId){$("nwm-gmail-status").textContent="Seleziona prima un Lead.";return;}
      if(!value){$("nwm-gmail-status").textContent="Inserisci il recapito da associare al Lead.";return;}
      button.disabled=true;
      try{
        await gmailContactsAction({action:"add",lead_id:leadId,contact_type:type,value,source_url:source||null});
        $("nwm-gmail-contact-value").value="";$("nwm-gmail-contact-source").value="";
        await loadGmailLeadContacts();
        $("nwm-gmail-status").textContent=type==="email"?"Email confermata e inserita nel filtro Gmail in sola lettura.":"Recapito inserito nel registro centrale; nessuna chiamata o messaggio è stato inviato.";
      }
      catch(error){$("nwm-gmail-status").textContent="Recapito non salvato: "+error.message;}
      finally{button.disabled=false;}
    });
    loadGmailLeadOptions().then(()=>{
      const select=$("nwm-manual-activity-lead");
      select.replaceChildren(new Option(gmailLeadOptions.length?"Seleziona un Lead":"Nessun Lead disponibile",""));
      gmailLeadOptions.forEach(lead=>select.add(new Option(String(lead.display_name||"Lead senza nome"),lead.id)));
    });
    function renderConversationList(){
      const target=$("nwm-conversation-list");target.replaceChildren();
      if(!records.length){target.textContent="Nessuna conversazione idonea da mostrare.";return;}
      records.forEach(record=>{
        const button=document.createElement("button");button.type="button";button.className="nwm-conversation";
        button.setAttribute("aria-current",record.conversation_id===$("nwm-candidate").value?"true":"false");
        const title=document.createElement("strong");title.textContent=String(record.lead_name||"Lead senza nome");
        const detail=document.createElement("small");detail.textContent=String(record.objective||"Obiettivo non specificato")+" · "+String(record.channel||"Canale non specificato");
        const state=document.createElement("small");state.textContent="Conversazione "+String(record.conversation_status||"attiva");
        button.append(title,detail,state);
        button.addEventListener("click",()=>{$("nwm-candidate").value=record.conversation_id;renderConversationList();loadGmailLeadContacts();loadSelected().catch(error=>setStatus(error.message));});
        const row=document.createElement("div");row.className="nwm-row";row.style.cssText="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;margin:0;padding:0;border:0";
        row.append(button);
        if(record.lead_id){
          const openLead=document.createElement("a");openLead.className="nwm-muted";openLead.textContent="Apri scheda Lead";openLead.href="/nextway-ai.html?openLead="+encodeURIComponent(record.lead_id);openLead.style.cssText="padding:8px;text-decoration:underline;white-space:nowrap";
          row.append(openLead);
        }
        target.append(row);
      });
    }

    const multichannelTypes={email:"email",whatsapp:"whatsapp",facebook:"facebook_messenger",instagram:"instagram_direct",linkedin:"linkedin"};
    let multichannelContacts=[];
    async function loadMultichannelContacts(record){
      const target=$("nwm-multichannel-contacts"),button=$("nwm-multichannel-save");
      target.replaceChildren();button.disabled=true;multichannelContacts=[];
      if(!record){target.textContent="Seleziona un Lead per caricare i recapiti verificati.";return;}
      target.textContent="Caricamento dei recapiti verificati…";
      try{
        const result=await gmailContactsAction({action:"list",lead_id:record.lead_id});
        multichannelContacts=(Array.isArray(result.contacts)?result.contacts:[]).filter(contact=>contact&&contact.verification_status==="verified"&&multichannelTypes[String(contact.contact_type||"").toLowerCase()]);
        target.replaceChildren();
        if(!multichannelContacts.length){target.textContent="Nessun recapito verificato e supportato. Verifica prima i recapiti Facebook, LinkedIn, Instagram, WhatsApp o email.";return;}
        multichannelContacts.forEach((contact,index)=>{
          const channel=multichannelTypes[String(contact.contact_type).toLowerCase()];
          const card=document.createElement("section");card.className="nwm-row";card.style.cssText="margin:8px 0;padding:12px;border:1px solid #dce4ef;border-radius:10px";
          const heading=document.createElement("strong");heading.textContent=String(contact.contact_type).toUpperCase()+" · "+String(contact.display_value||"Recapito verificato");
          const source=document.createElement("p");source.className="nwm-muted";source.textContent="Recapito verificato · Canale: "+channel;
          const message=document.createElement("textarea");message.maxLength=5000;message.rows=3;message.placeholder="Scrivi il messaggio specifico per questo canale";message.dataset.multichannelMessage=String(index);message.style.cssText="width:100%;box-sizing:border-box;margin:8px 0;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit";
          const approve=document.createElement("input");approve.type="checkbox";approve.dataset.multichannelApprove=String(index);
          const label=document.createElement("label");label.style.cssText="display:flex;gap:8px;align-items:flex-start;font-size:13px";
          const labelText=document.createElement("span");labelText.textContent="Ho verificato l'autorizzazione per questo canale e approvo personalmente questo testo.";
          label.append(approve,labelText);card.append(heading,source,message,label);target.append(card);
        });
        button.disabled=false;
      }catch(error){target.textContent="Recapiti non disponibili: "+error.message;}
    }
    $("nwm-multichannel-save").addEventListener("click",async()=>{
      const record=selectedRecord(),button=$("nwm-multichannel-save");
      if(!record){$("nwm-multichannel-status").textContent="Seleziona un Lead idoneo.";return;}
      const basis=$("nwm-basis").value.trim(),evidence=$("nwm-evidence").value.trim();
      if(!basis||!evidence){$("nwm-multichannel-status").textContent="Inserisci la base giuridica documentata e il riferimento della prova.";return;}
      const targets=multichannelContacts.map((contact,index)=>({
        contact_id:String(contact.id||""),contact_type:String(contact.contact_type||"").toLowerCase(),
        verification_status:contact.verification_status,
        approved:!!$("nwm-multichannel-contacts").querySelector('[data-multichannel-approve="'+index+'"]')?.checked,
        first_message:$("nwm-multichannel-contacts").querySelector('[data-multichannel-message="'+index+'"]')?.value||""
      })).filter(item=>item.approved);
      if(!targets.length){$("nwm-multichannel-status").textContent="Approva almeno un messaggio selezionando la conferma del relativo canale.";return;}
      if(targets.some(item=>!item.contact_id||!item.first_message.trim())){$("nwm-multichannel-status").textContent="Ogni canale approvato deve avere un recapito identificato e un testo non vuoto.";return;}
      button.disabled=true;
      try{
        const now=new Date().toISOString(),validDate=$("nwm-valid-until").value?new Date($("nwm-valid-until").value+"T23:59:59.000Z").toISOString():null;
        const {c,s}=await cloud.active();activeClient=c;persistence=persistenceApi.create(c);
        const result=buildMultiChannelPlans(planner,{
          now,actor_id:s.user.id,workspace_id:record.workspace_id,lead_id:record.lead_id,
          conversation_id:record.conversation_id,legal_basis:basis,evidence_ref:evidence,valid_until:validDate,
          sequence_prefix:"nw-"+record.lead_id+"-"+now.slice(0,10).replace(/-/g,""),targets
        });
        let saved=0;
        for(const plan of result.plans){
          const authorization={workspace_id:record.workspace_id,lead_id:record.lead_id,purpose:"direct_marketing",legal_basis:basis,basis,channels:[plan.channel],evidence_ref:evidence,status:"approved",reviewed_at:now,valid_until:validDate,expires_at:validDate};
          await persistence.saveAuthorization(authorization);
          const queued=await persistence.enqueueSequence(plan);
          if(queued&&queued.status==="duplicate")throw new Error("duplicate_sequence_for_"+plan.channel);
          saved++;
        }
        $("nwm-multichannel-status").textContent=saved+" canali registrati separatamente. Nessun messaggio è stato inviato.";
        await loadSelected();
      }catch(error){$("nwm-multichannel-status").textContent="Registrazione parziale o non completata: "+error.message+". Controlla la coda prima di riprovare.";}
      finally{button.disabled=false;}
    });

    function renderContactDetails(record){
      const target=$("nwm-contact-details");target.replaceChildren();
      if(!record){target.textContent="Seleziona una conversazione per vedere i dettagli del Lead.";return;}
      [["Lead",record.lead_name],["Obiettivo",record.objective],["Canale origine",record.channel],
       ["Stato conversazione",record.conversation_status],["ID Lead",record.lead_id],["Workspace",record.workspace_id]]
      .forEach(([label,value])=>{if(value==null||value==="")return;const p=document.createElement("p");const strong=document.createElement("strong");strong.textContent=label+": ";p.append(strong,document.createTextNode(String(value)));target.append(p);});
      const note=document.createElement("p");note.textContent="Idoneità CRM verificata; invio automatico disabilitato.";target.append(note);
    }
    function renderQueue(snapshot,leadId){
      const target=$("nwm-queue");target.replaceChildren();const jobs=snapshot&&Array.isArray(snapshot.jobs)?snapshot.jobs.filter(job=>job&&job.lead_id===leadId):[];
      if(!jobs.length){target.textContent="Nessun messaggio programmato per questo Lead.";return;}
      const sequences=(snapshot&&Array.isArray(snapshot.sequences)?snapshot.sequences:[]).filter(sequence=>sequence&&sequence.lead_id===leadId);
      jobs.forEach(job=>{const row=document.createElement("div");row.className="nwm-row";const title=document.createElement("strong");title.textContent=String(job.channel||"Canale")+" · "+String(job.status||"stato non disponibile");const detail=document.createElement("p");detail.className="nwm-muted";detail.textContent="Programmato: "+String(job.scheduled_at||"non indicato")+" · "+String(job.body||"");row.append(title,detail);target.append(row);});
      const recoverable=sequences.filter(sequence=>["scheduled","paused","draft"].includes(sequence.status));
      recoverable.forEach(sequence=>{
        const sequenceJobs=buildRecoverableDraft(jobs,sequence.id);
        if(!sequenceJobs.messages.length)return;
        const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent="Riprendi testi come bozza";
        button.addEventListener("click",()=>{
          for(let index=1;index<=5;index++)$("nwm-message-"+index).value=sequenceJobs.messages[index-1]||"";
          $("nwm-channel").value=sequenceJobs.channel;
          $("nwm-approved").checked=false;
          setStatus("Test recuperati dalla coda salvata. La sequenza originale resta invariata; verifica e approva nuovamente prima di qualsiasi nuovo accodamento. Nessun messaggio viene inviato.");
          $("nwm-message-1").scrollIntoView({behavior:"smooth",block:"center"});
        });
        const label=document.createElement("p");label.className="nwm-muted";label.textContent="Sequenza "+String(sequence.sequence_key||sequence.id)+" · "+sequence.status;
        target.append(label,button);
      });
      const note=document.createElement("p");note.className="nwm-muted";note.textContent="I testi programmati sono conservati nella coda e possono essere ripresi nell'editor. La ripresa non modifica la sequenza originale. Dispatch provider: disabilitato.";target.append(note);
    }
    function renderFollowUps(record){
      const target=$("nwm-followups");target.replaceChildren();
      if(!record){target.textContent="Seleziona un Lead per consultare i follow-up.";return;}
      const items=crm.listOpenFollowUps(record.activities,Date.now());
      if(!items.length){target.textContent="Nessun follow-up aperto per questo Lead.";return;}
      const heading=document.createElement("strong");
      const overdue=items.filter(item=>item.follow_up_state==="overdue").length;
      heading.textContent=items.length+" follow-up aperti · "+overdue+" scaduti";
      target.append(heading);
      const agendaLink=document.createElement("a");agendaLink.href="/nextway-dashboard.html";agendaLink.textContent="Apri agenda completa";agendaLink.style.cssText="display:inline-block;margin:8px 0;padding:7px 10px;text-decoration:underline";
      target.append(agendaLink);
      items.forEach(item=>{
        const row=document.createElement("p");row.className="nwm-muted";
        const when=new Date(item.next_action_timestamp).toLocaleString("it-IT");
        row.textContent=(item.follow_up_state==="overdue"?"SCADUTO · ":"In programma · ")+when+" · "+String(item.subject||item.activity_type||"Attività");
        const actions=document.createElement("span");actions.style.cssText="display:inline-flex;gap:6px;margin-left:8px;flex-wrap:wrap";
        [["done","Completa"],["cancelled","Annulla"]].forEach(([status,label])=>{
          const button=document.createElement("button");button.type="button";button.className="secondary";button.textContent=label;
          button.addEventListener("click",async()=>{
            button.disabled=true;
            try{
              await cloud.setLeadActivityStatus(item.id,status);
              setStatus(status==="done"?"Follow-up completato.":"Follow-up annullato.");
              await refresh();
              const selected=records.find(candidate=>candidate.lead_id===record.lead_id);
              if(selected){$("nwm-candidate").value=selected.conversation_id;await loadSelected();}
            }catch(error){setStatus("Aggiornamento follow-up non riuscito: "+error.message);button.disabled=false;}
          });
          actions.append(button);
        });
        const wrapper=document.createElement("div");wrapper.append(row,actions);target.append(wrapper);
      });
    }
    function renderHistory(record, snapshot){
      const target=$("nwm-history");target.replaceChildren();
      if(!record){target.textContent="Seleziona un Lead per consultare lo storico.";return;}
      renderFollowUps(record);
      const entries=crm.buildTimeline(record,snapshot&&snapshot.jobs,{
        channel:$("nwm-history-channel").value,direction:$("nwm-history-direction").value
      });
      if(!entries.length){target.textContent="Nessuna voce corrisponde ai filtri selezionati.";return;}
      entries.forEach(item=>{
        const row=document.createElement("article");row.className="nwm-row";
        const title=document.createElement("strong");title.textContent=String(item.title)+" · "+String(item.channel)+" · "+String(item.direction==="inbound"?"in entrata":item.direction==="outbound"?"in uscita":"nota");
        const date=document.createElement("p");date.className="nwm-muted";date.textContent=(item.at?new Date(item.at).toLocaleString("it-IT"):"Data non disponibile")+" · "+String(item.source_label||"Fonte non specificata")+" · "+item.status;
        const body=document.createElement("p");body.style.cssText="margin:5px 0;white-space:pre-wrap;overflow-wrap:anywhere";body.textContent=item.body||"";
        row.append(title,date,body);
        if(item.next_action_status==="open"&&item.next_action_at){
          const followUp=document.createElement("p");followUp.className="nwm-muted";
          followUp.textContent="Prossimo follow-up: "+new Date(item.next_action_at).toLocaleString("it-IT")+" · attività aperta";
          row.append(followUp);
        }
        target.append(row);
      });
    }
    async function loadAuthorizations(record){
      const target=$("nwm-authorizations");target.replaceChildren();
      const {data,error}=await activeClient.from("nextway_messaging_authorizations").select("id,channels,status,created_at,valid_until").eq("workspace_id",record.workspace_id).eq("lead_id",record.lead_id).order("created_at",{ascending:false}).limit(20);
      if(error){target.textContent="Lettura autorizzazioni non disponibile per questo ruolo: "+error.message;return;}
      const now=Date.now();
      const visibleRows=(data||[]).filter(item=>item.status==="approved"||item.status==="expired");
      if(!visibleRows.length){target.textContent="Nessuna autorizzazione attiva registrata per questo Lead.";return;}
      visibleRows.forEach(item=>{
        const expired=item.status==="expired"||(item.valid_until&&Date.parse(item.valid_until)<=now);
        const validity=item.valid_until?" · "+(expired?"Scaduta il ":"Valida fino al ")+new Date(item.valid_until).toLocaleString("it-IT"):" · Senza scadenza registrata";
        const row=document.createElement("div");row.className="nwm-row";const info=document.createElement("span");info.textContent="Canali: "+item.channels.join(", ")+" · Registrata: "+new Date(item.created_at).toLocaleString("it-IT")+validity+(expired?" · AUTORIZZAZIONE SCADUTA":" · AUTORIZZAZIONE ATTIVA");
        if(expired){row.append(info);target.append(row);return;}
        const revoke=document.createElement("button");revoke.type="button";revoke.className="secondary";revoke.textContent="Revoca autorizzazione";
        revoke.addEventListener("click",async()=>{const reason=$("nwm-revoke-reason").value.trim();if(!reason){setStatus("Inserisci il motivo della revoca prima di procedere.");return;}if(!root.confirm("Confermi la revoca? I messaggi programmati collegati verranno soppressi."))return;revoke.disabled=true;try{await persistence.revokeAuthorization({workspace_id:record.workspace_id,authorization_id:item.id,reason});setStatus("Autorizzazione revocata. I messaggi collegati sono stati soppressi.");await loadSelected();}catch(error){setStatus("Revoca non riuscita: "+error.message);revoke.disabled=false;}});
        row.append(info,document.createTextNode(" "),revoke);target.append(row);
      });
    }
    async function loadSelected(){
      const record=selectedRecord();if(!record){$("nwm-authorizations").textContent="Seleziona una conversazione idonea.";$("nwm-queue").textContent="Nessun Lead selezionato.";renderHistory(null,null);renderFollowUps(null);renderContactDetails(null);await loadMultichannelContacts(null);return;}
      renderContactDetails(record);renderConversationList();renderFollowUps(record);
      await loadAuthorizations(record);
      await loadMultichannelContacts(record);
      try{const snapshot=await persistence.queueSnapshot({workspace_id:record.workspace_id,lead_id:record.lead_id});renderQueue(snapshot,record.lead_id);renderHistory(record,snapshot);}
      catch(error){$("nwm-queue").textContent="Coda non disponibile: "+error.message;renderHistory(record,null);}
    }
    async function renderLifecycleAudit(excludedRecords){
      const target=$("nwm-lifecycle-audit");target.replaceChildren();
      const leadIds=[...new Set(excludedRecords.map(record=>record.lead_id).filter(Boolean))];
      if(!leadIds.length){target.textContent="Nessun arresto automatico da mostrare.";return;}
      target.textContent="Caricamento storico arresti automatici…";
      try{
        const {data,error}=await activeClient.from("nextway_messaging_audit")
          .select("lead_id,action,reason,created_at")
          .in("lead_id",leadIds)
          .eq("action","lead_ineligible_queue_suppressed")
          .order("created_at",{ascending:false})
          .limit(50);
        if(error)throw error;
        target.replaceChildren();
        const heading=document.createElement("strong");
        heading.textContent="Storico arresti automatici della coda · "+(data||[]).length;
        target.append(heading);
        if(!data||!data.length){
          const empty=document.createElement("p");empty.textContent="Nessun arresto automatico registrato per i Lead esclusi selezionati.";target.append(empty);return;
        }
        data.forEach(item=>{
          const lead=excludedRecords.find(record=>record.lead_id===item.lead_id);
          const row=document.createElement("p");row.className="nwm-muted";
          row.textContent=String(lead&&lead.lead_name||"Lead")+" · "+String(item.reason||"Motivo non specificato")+" · "+(item.created_at?new Date(item.created_at).toLocaleString("it-IT"):"Data non disponibile");
          target.append(row);
        });
      }catch(error){
        target.textContent="Storico arresti automatici non disponibile per questo ruolo o in questo momento. La soppressione server-side resta attiva.";
      }
    }
    function renderExcluded(excludedRecords){
      const target=$("nwm-excluded");target.replaceChildren();
      if(!excludedRecords.length){target.textContent="Nessuna conversazione esclusa.";return;}
      const labels={
        lead_relation_missing:"Collegamento al Lead mancante",
        lead_id_mismatch:"Identificativo del Lead non coerente",
        workspace_missing:"Lead non associato a un workspace",
        conversation_not_active:"Conversazione non attiva",
        lead_archived:"Lead archiviato",
        lead_status_excluded:"Stato del Lead escluso dal flusso",
        identity_not_confirmed:"Identità del Lead non confermata",
        crm_category_not_confirmed:"Categoria CRM non confermata",
        lead_not_verified:"Lead non ancora verificato",
        manual_review_missing:"Revisione manuale non completata"
      };
      const actions={
        lead_relation_missing:"Verificare il collegamento tra conversazione e Lead nel CRM.",
        lead_id_mismatch:"Verificare che conversazione e Lead abbiano lo stesso identificativo.",
        workspace_missing:"Verificare l'associazione del Lead al workspace corretto.",
        conversation_not_active:"La conversazione deve risultare aperta o in lavorazione.",
        lead_archived:"Il Lead archiviato non viene proposto per il contatto.",
        lead_status_excluded:"Controllare lo stato CRM; non riattivarlo senza una valutazione umana.",
        identity_not_confirmed:"Completare la verifica dell'identità nel CRM, se supportata da evidenze.",
        crm_category_not_confirmed:"Confermare una categoria CRM ammessa, se corretta.",
        lead_not_verified:"Completare la verifica del Lead prima di valutarne il contatto.",
        manual_review_missing:"Completare la revisione manuale del Lead prima di valutarne il contatto."
      };
      excludedRecords.forEach(record=>{
        const row=document.createElement("article");row.className="nwm-row";
        const heading=document.createElement("strong");heading.textContent=String(record.lead_name||"Lead senza nome")+" · "+String(record.objective||"obiettivo non specificato");
        const reason=document.createElement("p");reason.style.cssText="margin:5px 0";reason.textContent="Motivo: "+(labels[record.reason]||"Criterio di idoneità non soddisfatto ("+String(record.reason||"non specificato")+")");
        const detail=document.createElement("p");detail.className="nwm-muted";detail.textContent="Conversazione: "+String(record.conversation_status||"stato non specificato")+" · Canale: "+String(record.channel||"non specificato");
        const action=document.createElement("p");action.className="nwm-muted";action.textContent="Verifica suggerita: "+(actions[record.reason]||"Controllare i dati CRM e la motivazione tecnica prima di intervenire.");
        row.append(heading,reason,detail,action);target.append(row);
      });
    }
    async function refresh(){
      $("nwm-refresh").disabled=true;$("nwm-candidate").disabled=true;setStatus("Lettura CRM e caricamento della coda…");
      try{
        const {c}=await cloud.active();activeClient=c;persistence=persistenceApi.create(c);
        const snapshot=await crm.loadSnapshot(c,100);records=snapshot.records;
        const excludedRecords=records.filter(record=>record.eligibility==="excluded");renderExcluded(excludedRecords);await renderLifecycleAudit(excludedRecords);
        records=records.filter(record=>record.eligibility==="candidate");
        $("nwm-candidate").replaceChildren(new Option(records.length?"Seleziona Lead idoneo":"Nessun Lead idoneo",""));
        records.forEach(record=>$("nwm-candidate").add(new Option(record.lead_name+" · "+record.objective+" · "+record.channel,record.conversation_id)));
        $("nwm-candidate").disabled=records.length===0;
        if(records.length){$("nwm-candidate").value=records[0].conversation_id;renderConversationList();await loadGmailLeadContacts();await loadSelected();}
        else{
          renderConversationList();renderContactDetails(null);renderFollowUps(null);renderHistory(null,null);
          $("nwm-authorizations").textContent="Seleziona una conversazione idonea.";
          $("nwm-queue").textContent="Nessun Lead selezionato.";
        }
        setStatus("Conversazioni: "+snapshot.counts.conversations+" · Idonee: "+snapshot.counts.candidates+" · Escluse: "+snapshot.counts.excluded+". Invii automatici disabilitati.");
      }catch(error){const detail=error&&error.stack?String(error.stack):String(error&&error.message||error);setStatus("CRM non caricato: "+detail);}finally{$("nwm-refresh").disabled=false;}
    }
    $("nwm-refresh").addEventListener("click",refresh);
    $("nwm-candidate").addEventListener("change",()=>{renderConversationList();loadGmailLeadContacts();loadSelected().catch(error=>setStatus(error.message));});
    $("nwm-history-channel").addEventListener("change",()=>{const record=selectedRecord();if(record)loadSelected().catch(error=>setStatus(error.message));});
    $("nwm-history-direction").addEventListener("change",()=>{const record=selectedRecord();if(record)loadSelected().catch(error=>setStatus(error.message));});
    async function loadManualActivityHistory(){
      const target=$("nwm-manual-activity-history"),leadId=$("nwm-manual-activity-lead").value;
      target.replaceChildren();
      if(!leadId){target.textContent="Seleziona un Lead per consultare lo storico delle attività.";return;}
      target.textContent="Caricamento storico…";
      try{
        const activities=await cloud.getLeadActivities(leadId);
        target.replaceChildren();
        const heading=document.createElement("p");heading.className="nwm-muted";
        heading.textContent="Attività registrate: "+activities.length+" · le registrazioni manuali restano non verificate.";
        target.append(heading);
        if(!activities.length){const empty=document.createElement("p");empty.className="nwm-muted";empty.textContent="Nessuna attività registrata per questo Lead.";target.append(empty);return;}
        activities.forEach(activity=>{
          const row=document.createElement("article");row.className="nwm-row";
          const title=document.createElement("strong");title.textContent=String(activity.subject||"Attività")+" · "+String(activity.activity_type||"nota");
          const date=document.createElement("p");date.className="nwm-muted";date.textContent=(activity.occurred_at?new Date(activity.occurred_at).toLocaleString("it-IT"):"Data non disponibile")+" · "+(activity.source_system==="gmail"?"Gmail · sola lettura":"Inserimento manuale");
          const details=document.createElement("p");details.style.cssText="white-space:pre-wrap;overflow-wrap:anywhere";details.textContent=String(activity.details||"");
          row.append(title,date,details);
          if(activity.next_action_at){
            const followUpDate=new Date(activity.next_action_at);
            if(Number.isFinite(followUpDate.getTime())){
              const followUp=document.createElement("p");followUp.className="nwm-muted";
              followUp.textContent="Prossimo follow-up: "+followUpDate.toLocaleString("it-IT")+" · "+(activity.next_action_status==="done"?"Completato":"Aperto");
              row.append(followUp);
            }
          }
          target.append(row);
        });
      }catch(error){target.textContent="Storico non disponibile: "+String(error.message||error);}
    }
    $("nwm-manual-activity-lead").addEventListener("change",loadManualActivityHistory);
    $("nwm-history-save").addEventListener("click",async()=>{
      const leadId=$("nwm-manual-activity-lead").value;
      const lead=gmailLeadOptions.find(item=>item.id===leadId);
      if(!leadId||!lead){setStatus("Seleziona un Lead disponibile per la registrazione manuale.");return;}
      const subject=$("nwm-history-subject").value.trim(),details=$("nwm-history-details").value.trim();
      if(!subject){setStatus("Inserisci l'oggetto dell'interazione.");return;}
      const button=$("nwm-history-save");button.disabled=true;
      try{
        const kind=$("nwm-history-type").value,channel=$("nwm-history-channel-entry").value,direction=$("nwm-history-direction-entry").value;
        const enteredAt=$("nwm-history-date").value?new Date($("nwm-history-date").value).toISOString():new Date().toISOString();
        const nextActionValue=$("nwm-next-action-date").value;
        const nextActionAt=nextActionValue?new Date(nextActionValue).toISOString():null;
        if(nextActionValue&&!Number.isFinite(Date.parse(nextActionAt)))throw new Error("Data del follow-up non valida.");
        const metadata="[Inserimento manuale · non verificato · Canale: "+channel+" · Direzione: "+direction+"]";
        const body=details?metadata+" "+details:metadata;
        await cloud.addLeadActivity(leadId,{activity_type:kind,subject,details:body,occurred_at:enteredAt,next_action_at:nextActionAt});
        $("nwm-history-subject").value="";$("nwm-history-details").value="";$("nwm-history-date").value="";$("nwm-next-action-date").value="";
        setStatus("Interazione registrata nello storico di "+String(lead.display_name||"Lead selezionato")+". Fonte: inserimento manuale, non verificato.");
        await loadManualActivityHistory();
      }catch(error){setStatus("Registrazione non riuscita: "+String(error.message||error));}
      finally{button.disabled=false;}
    });
    $("nwm-enqueue").addEventListener("click",async()=>{
      const record=selectedRecord();if(!record){setStatus("Seleziona prima un Lead idoneo.");return;}
      if(!$("nwm-approved").checked){setStatus("Conferma l'approvazione personale dei testi e la verifica dell'autorizzazione.");return;}
      const basis=$("nwm-basis").value.trim(),evidence=$("nwm-evidence").value.trim(),firstMessage=$("nwm-message-1").value.trim();
      if(!basis||!evidence||!firstMessage){setStatus("Base giuridica, prova documentale e primo contatto sono obbligatori.");return;}
      const button=$("nwm-enqueue");button.disabled=true;
      try{
        const now=new Date().toISOString(),validDate=$("nwm-valid-until").value?new Date($("nwm-valid-until").value+"T23:59:59.000Z").toISOString():null;
        const {c,s}=await cloud.active();activeClient=c;persistence=persistenceApi.create(c);
        const authorization={workspace_id:record.workspace_id,lead_id:record.lead_id,purpose:"direct_marketing",legal_basis:basis,basis,channels:[$("nwm-channel").value],evidence_ref:evidence,status:"approved",reviewed_at:now,valid_until:validDate,expires_at:validDate};
        const planned=buildApprovedPlan(planner,{actor_id:s.user.id,workspace_id:record.workspace_id,lead_id:record.lead_id,conversation_id:record.conversation_id,channel:$("nwm-channel").value,legal_basis:basis,evidence_ref:evidence,valid_until:validDate,first_message:firstMessage,follow_ups:[$("nwm-message-2").value,$("nwm-message-3").value,$("nwm-message-4").value,$("nwm-message-5").value],now});
        const beforeQueue=await persistence.queueSnapshot({workspace_id:record.workspace_id,lead_id:record.lead_id});
        if((beforeQueue.sequences||[]).some(sequence=>sequence.lead_id===record.lead_id&&sequence.sequence_key===planned.sequence_key))
          throw new Error("sequence_already_queued_no_new_authorization_saved");
        await persistence.saveAuthorization(authorization);
        const result=await persistence.enqueueSequence(planned);
        if(result&&result.status==="duplicate"){setStatus("Sequenza già presente: nessun duplicato creato. Verifica la coda prima di riprovare.");return;}
        setStatus("Autorizzazione registrata. "+result.jobs_created+" messaggi salvati nella coda. Nessun messaggio inviato.");
        $("nwm-approved").checked=false;for(let i=1;i<=5;i++)$("nwm-message-"+i).value="";
        await loadSelected();
      }catch(error){setStatus("Accodamento non completato: "+error.message+". Se l'autorizzazione è stata registrata, controllala prima di ripetere l'operazione.");}
      finally{button.disabled=false;}
    });
    $("nwm-record-event").addEventListener("click",async()=>{
      const record=selectedRecord();if(!record){setStatus("Seleziona prima un Lead.");return;}
      const button=$("nwm-record-event");button.disabled=true;
      try{
        const {c}=await cloud.active();persistence=persistenceApi.create(c);
        const key=$("nwm-event-key").value.trim()||("manual-"+record.lead_id+"-"+Date.now());
        const result=await persistence.recordInboundEvent({workspace_id:record.workspace_id,lead_id:record.lead_id,provider:"manual",provider_event_key:key,event_type:$("nwm-event-type").value,occurred_at:new Date().toISOString()});
        setStatus(eventResultMessage(result,$("nwm-event-type").value));
        $("nwm-event-key").value="";await loadSelected();
      }catch(error){setStatus("Registrazione evento non riuscita: "+error.message);}finally{button.disabled=false;}
    });
  }
  if(root.document){if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();}
  root.NEXTWAYMessagingUI=Object.freeze({buildApprovedPlan,buildMultiChannelPlans,buildRecoverableDraft,eventResultMessage,providerStatus,init});
})(typeof globalThis!=="undefined"?globalThis:this);
