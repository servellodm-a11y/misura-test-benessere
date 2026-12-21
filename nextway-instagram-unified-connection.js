(function(){
'use strict';
function init(){
 if(window.NEXTWAY_DEMO_MODE)return;
 const root=document.getElementById('nw-personal-branding');
 if(!root||root.querySelector('#nwb-instagram-unified')||!window.NEXTWAY_CLOUD)return;
 const card=document.createElement('section');
 card.id='nwb-instagram-unified';
 card.className='nwb-card';
 card.innerHTML='<h3 style="margin-top:0">Instagram professionale · Unified Login</h3><p class="nwb-muted">Collegamento dedicato alla nuova API Instagram di Meta. NEXTWAY riceve soltanto gli account professionali che scegli di condividere. La configurazione Meta include anche il permesso per i messaggi, ma NEXTWAY non usa le API di messaggistica: questa funzione legge soltanto i dati del profilo e gli account condivisi. Non pubblica contenuti e non modifica commenti.</p><button id="nwb-ig-unified-connect" type="button">Collega Instagram professionale</button> <button id="nwb-ig-unified-refresh" class="secondary" type="button">Aggiorna collegamento</button><div id="nwb-ig-unified-status" class="nwb-status" role="status" aria-live="polite">Verifica collegamento Instagram…</div><div id="nwb-ig-unified-assets" class="nwb-guide" aria-live="polite"></div>';
 const metaCard=root.querySelector('#nwb-meta-connection');
 if(metaCard&&metaCard.parentNode)metaCard.parentNode.insertBefore(card,metaCard.nextSibling);else root.append(card);
 const status=card.querySelector('#nwb-ig-unified-status');
 const assets=card.querySelector('#nwb-ig-unified-assets');
 async function context(){
  const active=await window.NEXTWAY_CLOUD.active();
  if(!active||!active.c||!active.s||!active.s.user)throw new Error('Accedi a NEXTWAY per gestire i collegamenti social.');
  return active;
 }
 function render(rows){
  assets.replaceChildren();
  if(!rows.length){assets.textContent='Nessun account Instagram professionale condiviso con NEXTWAY.';return;}
  const heading=document.createElement('strong');heading.textContent='Account Instagram professionali condivisi';assets.append(heading);
  const list=document.createElement('ul');
  for(const item of rows){const li=document.createElement('li');li.textContent=(item.username?'@'+item.username:'Account Instagram')+' · ID '+item.external_id;list.append(li);}
  assets.append(list);
 }
 async function load(){
  status.textContent='Lettura dello stato Unified Login…';assets.replaceChildren();
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-instagram-unified-oauth-status',{body:{}});
   if(error)throw error;
   if(!data||data.connected!==true){status.textContent='Instagram Unified Login non ancora collegato. La configurazione Meta e il relativo redirect server devono essere completati prima dell’autorizzazione.';render([]);return;}
   status.textContent='Collegamento Instagram Unified Login attivo. Account condivisi: '+(Array.isArray(data.assets)?data.assets.length:0)+'. Token conservato soltanto sul server.';
   render(Array.isArray(data.assets)?data.assets:[]);
  }catch(error){status.textContent='Stato Instagram non disponibile: '+(error.message||'errore di connessione');}
 }
 card.querySelector('#nwb-ig-unified-connect').addEventListener('click',async()=>{
  const button=card.querySelector('#nwb-ig-unified-connect');button.disabled=true;status.textContent='Preparazione del collegamento Instagram…';
  try{
   const {c}=await context();
   const {data,error}=await c.functions.invoke('nextway-instagram-unified-oauth-start',{body:{}});
   if(error)throw error;
   if(!data||typeof data.authorization_url!=='string'||!data.authorization_url.startsWith('https://www.facebook.com/dialog/oauth?'))throw new Error(data?.error||'URL di autorizzazione non valido.');
   window.location.assign(data.authorization_url);
  }catch(error){status.textContent='Collegamento non avviato: '+(error.message||'errore');button.disabled=false;}
 });
 card.querySelector('#nwb-ig-unified-refresh').addEventListener('click',load);
 const result=new URLSearchParams(window.location.search).get('instagram_unified');
 if(result){
  const messages={connected:'Account Instagram professionale collegato.',authorization_failed:'Autorizzazione Instagram non completata.',authorization_state_invalid:'Richiesta scaduta o non valida.',nextway_account_inactive:'Account NEXTWAY non attivo.',server_configuration_missing:'Configurazione server Instagram da completare.',token_exchange_failed:'Meta non ha convalidato l’autorizzazione.',asset_discovery_failed:'Non è stato possibile recuperare gli account Instagram condivisi.',connection_storage_failed:'Non è stato possibile salvare il collegamento Instagram.'};
  status.textContent=messages[result]||'Esito del collegamento Instagram: '+result;
  const clean=new URL(window.location.href);clean.searchParams.delete('instagram_unified');window.history.replaceState({},'',clean.toString());
 }
 load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();