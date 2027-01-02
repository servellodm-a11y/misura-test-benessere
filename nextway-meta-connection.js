(function(){
'use strict';
function init(){
 if(window.NEXTWAY_DEMO_MODE)return;
 const root=document.getElementById('nw-personal-branding');
 if(!root||root.querySelector('#nwb-meta-connection')||!window.NEXTWAY_CLOUD)return;
 const card=document.createElement('section');
 card.id='nwb-meta-connection';
 card.className='nwb-card';
 card.innerHTML='<h3 style="margin-top:0">Collegamento Meta · Facebook Page e Instagram professionale</h3><p class="nwb-muted">Collega in sola lettura le Pagine Facebook che gestisci e gli account Instagram professionali collegati. Il profilo Facebook personale e gli account Instagram consumer non sono accessibili tramite questo flusso.</p><p class="nwb-muted">In questa fase NEXTWAY legge gli asset gestiti e, su richiesta, mostra gli ultimi 25 contenuti. La consultazione è temporanea: non salva post, non modifica contenuti, non pubblica e non legge messaggi.</p><section id="nwb-channel-operations" class="nwb-guide" aria-live="polite"><h4 style="margin-top:0">Stato operativo dei canali social</h4><div id="nwb-channel-list"></div><p class="nwb-muted">Il collegamento Meta abilita soltanto la consultazione in sola lettura. La pubblicazione resta manuale su tutti i canali e richiede sempre una tua azione.</p></section><button id="nwb-meta-connect" type="button">Collega account Meta</button> <button id="nwb-meta-refresh" class="secondary" type="button">Aggiorna collegamento</button><div id="nwb-meta-status" class="nwb-status" role="status" aria-live="polite">Verifica collegamento Meta…</div><div id="nwb-meta-assets" class="nwb-guide" aria-live="polite"></div><section id="nwb-meta-content" class="nwb-guide" aria-live="polite"></section>';
 const identity=root.querySelector('#nwb-identity-guide');
 if(identity)root.insertBefore(card,identity);else root.append(card);

 const unifiedCard=document.createElement('section');
 unifiedCard.id='nwb-instagram-unified-login';
 unifiedCard.className='nwb-card';
 unifiedCard.innerHTML='<h3 style="margin-top:0">Instagram professionale · accesso unificato</h3><p class="nwb-muted">Questo collegamento usa Facebook Login for Business con accesso unificato, separato dal precedente collegamento Facebook Page. NEXTWAY gestisce i messaggi in ingresso soltanto se la conversazione è associata a un Lead CRM. I messaggi privati e quelli non associati a Lead vengono esclusi prima della memorizzazione. Non invia risposte automatiche.</p><button id="nwb-instagram-unified-connect" type="button">Collega account Instagram</button> <button id="nwb-instagram-webhook-subscribe" class="secondary" type="button">Attiva ricezione messaggi</button> <button id="nwb-instagram-unified-refresh" class="secondary" type="button">Aggiorna stato</button><div id="nwb-instagram-unified-status" class="nwb-status" role="status" aria-live="polite">Lettura dello stato Instagram…</div><div id="nwb-instagram-unified-assets" class="nwb-guide" aria-live="polite"></div>';
 card.insertAdjacentElement('afterend',unifiedCard);
 const unifiedStatus=unifiedCard.querySelector('#nwb-instagram-unified-status');
 const unifiedAssets=unifiedCard.querySelector('#nwb-instagram-unified-assets');
 const unifiedConnect=unifiedCard.querySelector('#nwb-instagram-unified-connect');
 async function loadUnifiedStatus(){
  unifiedStatus.textContent='Lettura dello stato del collegamento Instagram…';
  unifiedAssets.replaceChildren();
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-instagram-unified-oauth-status',{body:{}});
   if(error)throw error;
   if(!data||typeof data.connected!=='boolean')throw new Error(data?.error||'Risposta non valida.');
   if(!data.connected){
    unifiedStatus.textContent='Instagram Unified Login non ancora collegato. Puoi avviare l’autorizzazione dal pulsante qui sopra.';
    return;
   }
   unifiedStatus.textContent='Collegamento Instagram attivo'+(data.connected_at?' dal '+new Date(data.connected_at).toLocaleString('it-IT'):'')+'.';
   const webhook=data.webhook_subscription||{};
   const webhookNote=document.createElement('p');webhookNote.className='nwb-muted';
   if(webhook.status==='active')webhookNote.textContent='Ricezione messaggi Instagram: attiva. Account sottoscritti: '+String(webhook.subscribed_accounts||0)+'.';
   else if(webhook.status==='failed')webhookNote.textContent='Ricezione messaggi Instagram: non attiva. Codice: '+String(webhook.error||'errore non specificato')+'.';
   else webhookNote.textContent='Ricezione messaggi Instagram: non ancora configurata.';
   unifiedAssets.append(webhookNote);
   const rows=Array.isArray(data.assets)?data.assets:[];
   if(!rows.length){const empty=document.createElement('p');empty.textContent='Account collegato, ma Meta non ha restituito account Instagram professionali condivisi con l’app.';unifiedAssets.append(empty);return;}
   const heading=document.createElement('strong');heading.textContent='Account Instagram professionali disponibili';unifiedAssets.append(heading);
   const list=document.createElement('ul');
   rows.forEach(item=>{const li=document.createElement('li');li.textContent=(item.username?'@'+item.username:'Account Instagram')+' · ID '+String(item.external_id||'non disponibile');list.append(li);});
   unifiedAssets.append(list);
  }catch(error){
   unifiedStatus.textContent='Stato Instagram non disponibile: '+(error.message||'errore di connessione')+'. Nessun dato è stato modificato.';
  }
 }
 unifiedConnect.addEventListener('click',async()=>{
  if(unifiedConnect.disabled)return;
  const popup=window.open('about:blank','nextwayInstagramUnified','popup,width=620,height=760');
  unifiedConnect.disabled=true;
  unifiedStatus.textContent='Preparazione dell’autorizzazione Instagram…';
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-instagram-unified-oauth-start',{body:{}});
   if(error)throw error;
   if(!data||typeof data.authorization_url!=='string')throw new Error(data?.error||'URL di autorizzazione non ricevuto.');
   const authorization=new URL(data.authorization_url);
   if(authorization.protocol!=='https:'||authorization.hostname!=='www.facebook.com'||authorization.pathname!=='/dialog/oauth')throw new Error('URL di autorizzazione Meta non valido.');
   if(popup&&!popup.closed){popup.location.replace(authorization.toString());unifiedStatus.textContent='Autorizzazione aperta in una nuova finestra. Completa i passaggi richiesti da Meta e poi torna qui per aggiornare lo stato.';}
   else{unifiedStatus.textContent='Il browser ha bloccato la finestra di autorizzazione. Apro il collegamento in questa scheda.';window.location.assign(authorization.toString());}
  }catch(error){
   if(popup&&!popup.closed)popup.close();
   unifiedStatus.textContent='Autorizzazione non avviata: '+(error.message||'errore')+'. Verifica la configurazione senza condividere token o chiavi.';
   unifiedConnect.disabled=false;
  }
 });
 unifiedCard.querySelector('#nwb-instagram-webhook-subscribe').addEventListener('click',async()=>{
  const button=unifiedCard.querySelector('#nwb-instagram-webhook-subscribe');
  button.disabled=true;unifiedStatus.textContent='Attivazione della ricezione messaggi in corso…';
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-instagram-unified-webhook-subscribe',{body:{}});
   if(error)throw error;
   if(!data||typeof data.status!=='string')throw new Error(data?.error||'Risposta non valida.');
   await loadUnifiedStatus();
  }catch(error){
   unifiedStatus.textContent='Ricezione messaggi non attivata: '+(error.message||'errore')+'. Il collegamento Instagram resta attivo.';
  }finally{button.disabled=false;}
 });
 unifiedCard.querySelector('#nwb-instagram-unified-refresh').addEventListener('click',loadUnifiedStatus);
 window.addEventListener('focus',()=>{if(!document.hidden){unifiedConnect.disabled=false;loadUnifiedStatus();}});
 const unifiedResult=new URLSearchParams(window.location.search).get('instagram_unified');
 if(unifiedResult){
  const messages={connected:'Instagram professionale collegato correttamente.',authorization_failed:'Autorizzazione Instagram non completata.',authorization_state_invalid:'Richiesta scaduta o non valida. Riprova da NEXTWAY.',nextway_account_inactive:'Account NEXTWAY non attivo.',server_configuration_missing:'Configurazione Instagram server da completare.',token_exchange_failed:'Meta non ha convalidato l’autorizzazione.',asset_discovery_failed:'Non è stato possibile recuperare gli account Instagram condivisi.',connection_storage_failed:'Non è stato possibile salvare il collegamento Instagram.'};
  unifiedStatus.textContent=messages[unifiedResult]||'Esito autorizzazione Instagram: '+unifiedResult;
  const clean=new URL(window.location.href);clean.searchParams.delete('instagram_unified');window.history.replaceState({},'',clean.toString());
 }
 loadUnifiedStatus();

 const status=card.querySelector('#nwb-meta-status');
 const assets=card.querySelector('#nwb-meta-assets');
 const contentPreview=card.querySelector('#nwb-meta-content');
 const channelList=card.querySelector('#nwb-channel-list');
 function renderChannelOperations(connectionKnown,rows){
  channelList.replaceChildren();
  const assetsByType=new Map();
  for(const item of rows){if(!assetsByType.has(item.asset_type))assetsByType.set(item.asset_type,[]);assetsByType.get(item.asset_type).push(item);}
  const channels=[
   {name:'Facebook · profilo personale',type:'manual',url:'https://www.facebook.com/',detail:'Non collegabile con il flusso Meta di NEXTWAY.'},
   {name:'Facebook · Pagina gestita',type:'facebook_page',url:'https://www.facebook.com/',detail:'Consultazione dei contenuti in sola lettura tramite Meta.'},
   {name:'LinkedIn · profilo personale',type:'manual',url:'https://www.linkedin.com/',detail:'Gestione manuale dal canale social; pubblicazione NEXTWAY autorizzata tramite collegamento LinkedIn separato, sempre con conferma manuale.'},
   {name:'Instagram · account professionale',type:'instagram_professional',url:'https://www.instagram.com/',detail:'Consultazione in sola lettura se collegato a una Pagina Facebook gestita.'},
   {name:'Instagram · account personale consumer',type:'manual',url:'https://www.instagram.com/',detail:'Gestione manuale; account consumer non supportato dal collegamento Meta.'}
  ];
  const list=document.createElement('ul');
  for(const channel of channels){
   const li=document.createElement('li');
   const title=document.createElement('strong');title.textContent=channel.name+' — ';
   let state='Gestione manuale';
   if(channel.type==='facebook_page'||channel.type==='instagram_professional'){
    const found=assetsByType.get(channel.type)||[];
    if(found.length)state='Collegato · sola lettura ('+found.map(item=>item.name).join(', ')+')';
    else if(connectionKnown===null)state='Stato collegamento non verificato · gestione manuale';
    else if(connectionKnown)state='Nessun asset gestito rilevato · gestione manuale';
    else state='Non collegato · gestione manuale';
   }
   const statusText=document.createElement('span');statusText.textContent=state+'. Pubblicazione: manuale.';
   const link=document.createElement('a');link.href=channel.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Apri piattaforma';
   li.append(title,statusText,document.createTextNode(' '),link);
   const detail=document.createElement('p');detail.className='nwb-muted';detail.textContent=channel.detail;
   li.append(detail);list.append(li);
  }
  channelList.append(list);
 }
 renderChannelOperations(null,[]);
 async function context(){
  const active=await window.NEXTWAY_CLOUD.active();
  if(!active||!active.c||!active.s||!active.s.user)throw new Error('Accedi a NEXTWAY per gestire i collegamenti social.');
  return active;
 }
 function showAssets(rows){
  assets.replaceChildren();contentPreview.replaceChildren();
  if(!rows.length){assets.textContent='Nessuna Pagina Facebook o account Instagram professionale collegato trovato.';return;}
  const heading=document.createElement('strong');heading.textContent='Asset gestiti rilevati';assets.append(heading);
  const list=document.createElement('ul');
  for(const item of rows){
   const li=document.createElement('li');
   const type=item.asset_type==='facebook_page'?'Facebook · Pagina gestita':'Instagram · Account professionale';
   const label=document.createElement('span');label.textContent=type+' — '+(item.username?'@'+item.username+' · ':'')+item.name;
   if(item.asset_type==='facebook_page'&&Array.isArray(item.page_tasks)&&item.page_tasks.length)label.textContent+=' · attività: '+item.page_tasks.join(', ');
   const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent='Mostra ultimi contenuti';
   button.addEventListener('click',()=>previewContent(item,button));
   li.append(label,document.createTextNode(' '),button);list.append(li);
  }
  assets.append(list);
 }
 async function previewContent(item,button){
  button.disabled=true;button.textContent='Lettura in corso…';contentPreview.replaceChildren();
  const heading=document.createElement('h4');heading.textContent='Anteprima contenuti · '+item.name;contentPreview.append(heading);
  const note=document.createElement('p');note.textContent='Sola lettura · massimo 25 elementi · nessun contenuto viene salvato in NEXTWAY.';contentPreview.append(note);
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-meta-content-preview',{body:{asset_id:item.id}});
   if(error)throw error;
   if(!data||!Array.isArray(data.items))throw new Error(data?.error||'Risposta non valida.');
   if(!data.items.length){const empty=document.createElement('p');empty.textContent='Nessun contenuto disponibile con i permessi attuali.';contentPreview.append(empty);return;}
   for(const post of data.items){
    const article=document.createElement('article');article.style.cssText='border-top:1px solid #dfe5ee;padding:12px 0';
    const meta=document.createElement('p');meta.className='nwb-muted';meta.textContent=[post.published_at?new Date(post.published_at).toLocaleString('it-IT'):'Data non disponibile',post.media_type||''].filter(Boolean).join(' · ');
    const body=document.createElement('p');body.textContent=post.text||'(Questo contenuto non contiene testo descrittivo.)';
    article.append(meta,body);
    if(post.permalink){const link=document.createElement('a');link.href=post.permalink;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Apri contenuto originale';article.append(link);}
    contentPreview.append(article);
   }
  }catch(error){const message=document.createElement('p');message.textContent='Anteprima non disponibile: '+(error.message||'errore di lettura');contentPreview.append(message);}
  finally{button.disabled=false;button.textContent='Aggiorna anteprima';}
 }
 async function load(){
  status.textContent='Lettura dello stato del collegamento…';assets.replaceChildren();
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-meta-oauth-status',{body:{}});
   if(error)throw error;
   if(!data||data.connected!==true){status.textContent='Meta non collegato. Per iniziare serve la configurazione server dell’app Meta e il relativo redirect OAuth.';showAssets([]);renderChannelOperations(false,[]);return;}
   const scopes=Array.isArray(data.granted_scopes)?data.granted_scopes:[];
   status.textContent='Collegato'+(data.display_name?' come '+data.display_name:'')+'. Permessi concessi: '+(scopes.join(', ')||'nessuno riportato')+'. Nessuna pubblicazione è abilitata.';
   const rows=Array.isArray(data.assets)?data.assets:[];renderChannelOperations(true,rows);showAssets(rows);
  }catch(error){status.textContent='Stato Meta non disponibile: '+(error.message||'errore di connessione');renderChannelOperations(null,[]);}
 }
 card.querySelector('#nwb-meta-connect').addEventListener('click',async()=>{
  const button=card.querySelector('#nwb-meta-connect');button.disabled=true;status.textContent='Preparazione del collegamento Meta…';
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-meta-oauth-start',{body:{}});
   if(error)throw error;
   if(!data||typeof data.authorization_url!=='string'||!data.authorization_url.startsWith('https://www.facebook.com/'))throw new Error(data?.error||'URL di autorizzazione non valido.');
   window.location.assign(data.authorization_url);
  }catch(error){status.textContent='Collegamento non avviato: '+(error.message||'errore');button.disabled=false;}
 });
 card.querySelector('#nwb-meta-refresh').addEventListener('click',load);
 const result=new URLSearchParams(window.location.search).get('meta_oauth');
 if(result){
  const messages={connected:'Collegamento Meta completato.',authorization_failed:'Autorizzazione Meta non completata.',authorization_state_invalid:'Richiesta scaduta o non valida.',nextway_account_inactive:'Account NEXTWAY non attivo.',server_configuration_missing:'Configurazione server Meta da completare.',token_exchange_failed:'Meta non ha convalidato l’autorizzazione.',asset_discovery_failed:'Non è stato possibile recuperare gli asset gestiti.',connection_storage_failed:'Non è stato possibile salvare il collegamento.'};
  status.textContent=messages[result]||'Esito del collegamento Meta: '+result;
  const clean=new URL(window.location.href);clean.searchParams.delete('meta_oauth');window.history.replaceState({},'',clean.toString());
 }
 load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();